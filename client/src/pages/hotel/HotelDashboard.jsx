import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BedDouble,
  Building2,
  CalendarCheck,
  MessageSquare,
  Sparkles,
  Tag,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import { bookingDisplayName } from '../../utils/bookingDisplayName'
import { formatDashboardSideWhen } from '../../utils/dashboardWhen'
import {
  DASH_PALETTE,
  ModernAreaChart,
  ModernDashHeader,
  ModernKpiCard,
  ModernMultiBarChart,
  ModernProgressList,
  ModernRingGauge,
  fmtCompact,
  fmtNpr,
  fmtNprCompact,
} from '../../components/dashboard/ModernDashboard'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function listFrom(data, keys = ['items']) {
  if (!data) return []
  if (Array.isArray(data)) return data
  for (const k of keys) {
    if (Array.isArray(data[k])) return data[k]
  }
  return []
}

function monthLabel(row) {
  if (row._id?.m) return MONTHS[(row._id.m || 1) - 1] || '?'
  return row.month || '?'
}

export default function HotelDashboard() {
  const { token, user } = useAuth()
  const [bookings, setBookings] = useState([])
  const [rooms, setRooms] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [bookRes, roomRes, anRes] = await Promise.all([
        apiFetch('/api/hotel/bookings', { token }),
        apiFetch('/api/hotel/rooms', { token }),
        apiFetch('/api/hotel/analytics', { token }),
      ])
      if (cancelled) return
      setBookings(bookRes.ok ? listFrom(bookRes.data, ['items', 'bookings']) : [])
      setRooms(roomRes.ok ? listFrom(roomRes.data, ['items', 'rooms']) : [])
      setAnalytics(anRes.ok ? anRes.data?.stats || anRes.data : null)
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [token])

  const totalB = bookings.length
  const pending = bookings.filter((b) =>
    ['pending', 'requested'].includes(String(b.status || '').toLowerCase())
  ).length
  const completed =
    analytics?.completed ??
    bookings.filter((b) => String(b.status || '').toLowerCase() === 'completed').length
  const confirmed = bookings.filter((b) =>
    ['confirmed', 'checked_in', 'accepted'].includes(String(b.status || '').toLowerCase())
  ).length
  const cancelled = bookings.filter((b) =>
    ['cancelled', 'rejected'].includes(String(b.status || '').toLowerCase())
  ).length
  const paid = bookings.filter(
    (b) => String(b.paymentStatus || '').toLowerCase() === 'paid'
  ).length
  const unpaidActive = bookings.filter(
    (b) =>
      !['paid', 'refunded'].includes(String(b.paymentStatus || '').toLowerCase()) &&
      !['cancelled', 'rejected', 'completed'].includes(String(b.status || '').toLowerCase()) &&
      Number(b.totalAmount) > 0
  ).length

  const revenue =
    analytics?.revenue ??
    bookings
      .filter((b) => String(b.paymentStatus || '').toLowerCase() === 'paid')
      .reduce((s, b) => s + (Number(b.paidAmount || b.totalAmount) || 0), 0)

  const occupancyPct =
    analytics?.occupancy == null ? null : Math.min(100, Math.round(Number(analytics.occupancy)))

  const revenueSeries = useMemo(() => {
    const raw = analytics?.monthly || []
    return raw.map((row) => ({
      label: monthLabel(row),
      value: Number(row.revenue) || 0,
    }))
  }, [analytics])

  const bookingSeries = useMemo(() => {
    const raw = analytics?.monthly || []
    return raw.map((row) => ({
      label: monthLabel(row),
      value: Number(row.count) || 0,
    }))
  }, [analytics])

  const roomComparison = useMemo(() => {
    const counts = new Map()
    bookings.forEach((b) => {
      const name = b.roomName || 'Room stay'
      const prev = counts.get(name) || { count: 0, rev: 0 }
      prev.count += 1
      prev.rev += Number(b.totalAmount) || 0
      counts.set(name, prev)
    })
    const entries = [...counts.entries()].sort((a, b) => b[1].count - a[1].count).slice(0, 5)
    const total = Math.max(1, entries.reduce((s, [, v]) => s + v.count, 0))
    return entries.map(([label, v], i) => ({
      label,
      value: v.count,
      display: fmtNprCompact(v.rev),
      share: Math.round((v.count / total) * 100),
      color: DASH_PALETTE[i % DASH_PALETTE.length],
    }))
  }, [bookings])

  const statusBars = useMemo(
    () => [
      { label: 'Confirmed', value: confirmed, color: '#0d9488' },
      { label: 'Pending', value: pending, color: '#f59e0b' },
      { label: 'Unpaid', value: unpaidActive, color: '#3b82f6' },
      { label: 'Completed', value: completed, color: '#2f8f5b' },
      { label: 'Cancelled', value: cancelled, color: '#e1574c' },
    ],
    [confirmed, pending, unpaidActive, completed, cancelled]
  )

  const completionPct = totalB ? Math.round((completed / totalB) * 100) : 0
  const paidPct = totalB ? Math.round((paid / totalB) * 100) : 0
  const pendingPct = totalB ? Math.round((pending / totalB) * 100) : 0

  return (
    <div className="gd-mdash">
      <ModernDashHeader
        icon={Building2}
        titleBold={user?.businessName || user?.name || 'Hotel'}
        titleLight="Dashboard"
        subtitle="Room inventory, guest reservations, occupancy, and NPR revenue performance."
        secondaryAction={
          <Link to="/hotel/ai" className="gd-mdash-cta gd-mdash-cta--ghost">
            <Sparkles className="h-3.5 w-3.5" />
            Ask AI
          </Link>
        }
        cta={
          <Link
            to={pending > 0 ? '/hotel/bookings' : '/hotel/rooms'}
            className={`gd-mdash-cta ${pending > 0 ? 'gd-mdash-cta--warn' : ''}`}
          >
            {pending > 0 ? `${pending} pending review` : 'Manage rooms'}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {/* 4-Card KPI Strip */}
      <div className="gd-mdash-kpis">
        <ModernKpiCard
          label="Total Revenue"
          value={loading ? '—' : fmtNprCompact(revenue)}
          delta={loading ? null : `${paid} paid`}
          deltaTone="good"
          caption={fmtNpr(revenue)}
          to="/hotel/analytics"
        />
        <ModernKpiCard
          label="Total Bookings"
          value={loading ? '—' : fmtCompact(totalB)}
          delta={loading ? null : pending > 0 ? `${pending} pending` : 'Up to date'}
          deltaTone={pending > 0 ? 'warn' : 'good'}
          caption={`${completed} completed stays`}
          to="/hotel/bookings"
        />
        <ModernKpiCard
          label="Occupancy Rate"
          value={loading ? '—' : occupancyPct == null ? '—' : `${occupancyPct}%`}
          delta={loading ? null : `${confirmed} active stays`}
          deltaTone="muted"
          caption="Based on live room availability"
          to="/hotel/analytics"
        />
        <ModernKpiCard
          label="Rooms Listed"
          value={loading ? '—' : fmtCompact(rooms.length)}
          delta={loading ? null : `${unpaidActive} unpaid bookings`}
          deltaTone={unpaidActive > 0 ? 'warn' : 'good'}
          caption="Active inventory in your property"
          to="/hotel/rooms"
        />
      </div>

      {/* Performance Overview */}
      <section className="gd-mdash-card">
        <div className="gd-mdash-card-head">
          <h2 className="gd-mdash-card-title">
            Performance <span>Overview</span>
          </h2>
          <Link to="/hotel/analytics" className="gd-mdash-chip">
            Full analytics
          </Link>
        </div>
        <div className="gd-mdash-overview-grid">
          <div className="gd-mdash-chart-box">
            <div className="gd-mdash-chart-hero">
              <div className="gd-mdash-chart-hero-stat">
                <strong>{loading ? '—' : fmtNprCompact(revenue)}</strong>
                <small>Monthly Revenue (NPR)</small>
              </div>
              <span className="gd-mdash-chip gd-mdash-chip--good">NPR</span>
            </div>
            {loading ? (
              <div className="gd-mdash-chart-empty">Loading chart…</div>
            ) : (
              <ModernAreaChart
                data={revenueSeries}
                color="#2f8f5b"
                formatValue={fmtNpr}
                gradientId="gdHotelRevArea"
                emptyText="Revenue trends will appear after bookings are recorded."
              />
            )}
          </div>

          <div className="gd-mdash-chart-box">
            <div className="gd-mdash-chart-hero">
              <div className="gd-mdash-chart-hero-stat">
                <strong>
                  {loading ? '—' : fmtCompact(bookingSeries.reduce((s, x) => s + x.value, 0))}
                </strong>
                <small>Monthly Bookings</small>
              </div>
              <span className="gd-mdash-chip">Volume</span>
            </div>
            {loading ? (
              <div className="gd-mdash-chart-empty">Loading chart…</div>
            ) : (
              <ModernMultiBarChart
                data={bookingSeries}
                formatValue={(v) => `${v} bookings`}
                emptyText="No monthly booking volume yet."
              />
            )}
          </div>
        </div>
      </section>

      {/* Middle 2-Column Section */}
      <div className="gd-mdash-grid-2">
        <div className="gd-mdash-stack">
          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">
                What&apos;s Working <span>· Recent Bookings</span>
              </h2>
              <Link to="/hotel/bookings" className="gd-mdash-chip">
                View all
              </Link>
            </div>
            <div className="gd-mdash-ranked">
              {bookings.length === 0 ? (
                <p className="gd-mdash-card-sub">No guest bookings yet.</p>
              ) : (
                bookings.slice(0, 5).map((b, i) => (
                  <Link to="/hotel/bookings" className="gd-mdash-ranked-row" key={b._id || b.id}>
                    <span
                      className="gd-mdash-icon-dot"
                      style={{ background: DASH_PALETTE[i % DASH_PALETTE.length] }}
                    >
                      {String(b.tourist?.name || 'G')[0].toUpperCase()}
                    </span>
                    <div className="gd-mdash-ranked-copy">
                      <strong>{bookingDisplayName(b)}</strong>
                      <small>
                        {b.tourist?.name || 'Guest'} · {formatDashboardSideWhen(b.createdAt).date}
                      </small>
                    </div>
                    <span className="gd-mdash-ranked-val">{fmtNprCompact(b.totalAmount || 0)}</span>
                    <span className="gd-mdash-ranked-tag">
                      {String(b.status || 'pending').replace(/_/g, ' ')}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </section>

          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">
                Room <span>Comparison</span>
              </h2>
              <span className="gd-mdash-chip">{rooms.length} rooms</span>
            </div>
            <ModernProgressList
              items={roomComparison}
              emptyText="Room demand comparisons appear once guests start booking."
            />
          </section>

          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">
                Property Insights <span>· Key Ratios</span>
              </h2>
              <span className="gd-mdash-chip">{rooms.length} rooms</span>
            </div>
            <div className="gd-mdash-gauges">
              <ModernRingGauge
                label="Occupancy"
                subtitle="Live capacity"
                pct={occupancyPct ?? 0}
                color="#2f8f5b"
              />
              <ModernRingGauge
                label="Completion"
                subtitle={`${completed} of ${totalB}`}
                pct={completionPct}
                color="#3b82f6"
              />
              <ModernRingGauge
                label="Paid Bookings"
                subtitle={`${paid} settled`}
                pct={paidPct}
                color="#0d9488"
              />
              <ModernRingGauge
                label="Pending Share"
                subtitle={`${pending} awaiting`}
                pct={pendingPct}
                color="#f59e0b"
              />
            </div>
          </section>
        </div>

        <div className="gd-mdash-stack">
          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <div className="gd-mdash-card-title-group">
                <h2 className="gd-mdash-card-title">What Needs Attention</h2>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </div>
              <span className="gd-mdash-chip gd-mdash-chip--warn">{pending} pending</span>
            </div>
            <div className="gd-mdash-callout">
              <strong>{pending} pending review</strong>
              <span>and {unpaidActive} active booking(s) awaiting Khalti payment.</span>
            </div>
            <ModernMultiBarChart
              data={statusBars}
              height={180}
              formatValue={(v) => `${v} bookings`}
            />
          </section>

          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">Alerts & Actions</h2>
              <span
                className={`gd-mdash-chip ${
                  pending + unpaidActive > 0 ? 'gd-mdash-chip--danger' : 'gd-mdash-chip--good'
                }`}
              >
                {pending + unpaidActive} items
              </span>
            </div>
            <div className="gd-mdash-alerts">
              <Link to="/hotel/bookings" className="gd-mdash-alert-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#d97706' }}>
                  <CalendarCheck className="h-4 w-4" />
                </span>
                <div className="gd-mdash-alert-copy">
                  <strong>Pending reservations</strong>
                  <span>Accept or respond to incoming stay requests promptly.</span>
                </div>
                <span className="gd-mdash-alert-metric" style={{ color: '#d97706' }}>
                  {pending}
                </span>
              </Link>
              <Link to="/hotel/offers" className="gd-mdash-alert-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#7c3aed' }}>
                  <Tag className="h-4 w-4" />
                </span>
                <div className="gd-mdash-alert-copy">
                  <strong>Manage room offers</strong>
                  <span>Promote off-peak rooms to boost occupancy rate.</span>
                </div>
                <span className="gd-mdash-alert-metric" style={{ color: '#7c3aed' }}>
                  Offers
                </span>
              </Link>
              <Link to="/hotel/chat" className="gd-mdash-alert-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#3b82f6' }}>
                  <MessageSquare className="h-4 w-4" />
                </span>
                <div className="gd-mdash-alert-copy">
                  <strong>Guest inbox</strong>
                  <span>Reply to tourist questions about rooms & check-in.</span>
                </div>
                <span className="gd-mdash-alert-metric" style={{ color: '#3b82f6' }}>
                  Chat
                </span>
              </Link>
            </div>
          </section>
          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">Recommendations</h2>
              <span className="gd-mdash-chip gd-mdash-chip--good">Live</span>
            </div>
            <div className="gd-mdash-recs">
              <Link to="/hotel/rooms" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#2f8f5b' }}>
                  <BedDouble className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Keep room photos & pricing fresh</strong>
                  <span>{rooms.length} room type(s) currently listed.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#2f8f5b' }}>
                  Edit
                </span>
              </Link>
              <Link to="/hotel/analytics" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#3b82f6' }}>
                  <BarChart3 className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Check detailed analytics</strong>
                  <span>Review seasonal trends and top-performing rooms.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#3b82f6' }}>
                  Open
                </span>
              </Link>
              <Link to="/hotel/profile" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#d97706' }}>
                  <Building2 className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Review hotel profile & policies</strong>
                  <span>Clear cancellation policies reduce disputes.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#d97706' }}>
                  View
                </span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
