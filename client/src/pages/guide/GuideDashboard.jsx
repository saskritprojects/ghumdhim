import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Calendar,
  CalendarCheck,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Star,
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

export default function GuideDashboard() {
  const { token, user } = useAuth()
  const [bookings, setBookings] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [bookRes, anRes] = await Promise.all([
        apiFetch('/api/guide/bookings', { token }),
        apiFetch('/api/guide/analytics', { token }),
      ])
      if (cancelled) return
      setBookings(bookRes.ok ? listFrom(bookRes.data, ['items', 'bookings']) : [])
      setAnalytics(anRes.ok ? anRes.data?.stats || anRes.data : null)
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [token])

  const totalB = analytics?.bookings ?? analytics?.totalBookings ?? bookings.length
  const availableDays = analytics?.availableDays ?? 0
  const completed =
    analytics?.completed ??
    bookings.filter((b) => String(b.status || '').toLowerCase() === 'completed').length
  const pending = bookings.filter((b) =>
    ['pending', 'requested'].includes(String(b.status || '').toLowerCase())
  ).length
  const accepted = bookings.filter((b) =>
    ['accepted', 'confirmed', 'upcoming', 'ongoing'].includes(
      String(b.status || '').toLowerCase()
    )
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
  const revenue = analytics?.revenue ?? analytics?.earnings ?? 0
  const rating = Number(analytics?.rating ?? user?.rating ?? 0)

  const revenueSeries = useMemo(
    () =>
      (analytics?.monthly || []).map((row) => ({
        label: monthLabel(row),
        value: Number(row.revenue) || 0,
      })),
    [analytics]
  )
  const bookingSeries = useMemo(
    () =>
      (analytics?.monthly || []).map((row) => ({
        label: monthLabel(row),
        value: Number(row.count) || 0,
      })),
    [analytics]
  )

  const trekComparison = useMemo(() => {
    const counts = new Map()
    bookings.forEach((b) => {
      const name = b.destinationLabel || b.destination || b.title || 'Guided trek'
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
      { label: 'Accepted', value: accepted, color: '#0d9488' },
      { label: 'Pending', value: pending, color: '#f59e0b' },
      { label: 'Unpaid', value: unpaidActive, color: '#3b82f6' },
      { label: 'Completed', value: completed, color: '#2f8f5b' },
      { label: 'Cancelled', value: cancelled, color: '#e1574c' },
    ],
    [accepted, pending, unpaidActive, completed, cancelled]
  )

  const bLen = Math.max(1, bookings.length)
  const completionPct = bookings.length ? Math.round((completed / bLen) * 100) : 0
  const paidPct = bookings.length ? Math.round((paid / bLen) * 100) : 0
  const ratingPct = rating > 0 ? Math.min(100, Math.round((rating / 5) * 100)) : 0
  const pendingPct = bookings.length ? Math.round((pending / bLen) * 100) : 0

  return (
    <div className="gd-mdash">
      <ModernDashHeader
        icon={ShieldCheck}
        titleBold={user?.name || 'Guide'}
        titleLight="Dashboard"
        subtitle="Guided treks, traveller requests, calendar availability, and NPR earnings."
        secondaryAction={
          <Link to="/guide/ai" className="gd-mdash-cta gd-mdash-cta--ghost">
            <Sparkles className="h-3.5 w-3.5" />
            Ask AI
          </Link>
        }
        cta={
          <Link
            to={pending > 0 ? '/guide/bookings' : '/guide/availability'}
            className={`gd-mdash-cta ${pending > 0 ? 'gd-mdash-cta--warn' : ''}`}
          >
            {pending > 0 ? `${pending} pending requests` : 'Update calendar'}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="gd-mdash-kpis">
        <ModernKpiCard
          label="Total Earnings"
          value={loading ? '—' : fmtNprCompact(revenue)}
          delta={loading ? null : `${paid} paid`}
          deltaTone="good"
          caption={fmtNpr(revenue)}
          to="/guide/analytics"
        />
        <ModernKpiCard
          label="Total Bookings"
          value={loading ? '—' : fmtCompact(totalB)}
          delta={loading ? null : pending > 0 ? `${pending} pending` : 'All caught up'}
          deltaTone={pending > 0 ? 'warn' : 'good'}
          caption={`${completed} completed treks`}
          to="/guide/bookings"
        />
        <ModernKpiCard
          label="Available Days"
          value={loading ? '—' : fmtCompact(availableDays)}
          delta={loading ? null : `${accepted} active`}
          deltaTone="muted"
          caption="Open slots on your calendar"
          to="/guide/availability"
        />
        <ModernKpiCard
          label="Guide Rating"
          value={loading ? '—' : rating > 0 ? `${rating.toFixed(1)} / 5` : '—'}
          delta={loading ? null : rating > 0 ? `${ratingPct}% score` : 'No reviews yet'}
          deltaTone={rating > 0 ? 'good' : 'muted'}
          caption="From verified tourist reviews"
          to="/guide/analytics"
        />
      </div>

      <section className="gd-mdash-card">
        <div className="gd-mdash-card-head">
          <h2 className="gd-mdash-card-title">
            Performance <span>Overview</span>
          </h2>
          <Link to="/guide/analytics" className="gd-mdash-chip">
            Full analytics
          </Link>
        </div>
        <div className="gd-mdash-overview-grid">
          <div className="gd-mdash-chart-box">
            <div className="gd-mdash-chart-hero">
              <div className="gd-mdash-chart-hero-stat">
                <strong>{loading ? '—' : fmtNprCompact(revenue)}</strong>
                <small>Monthly Earnings (NPR)</small>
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
                gradientId="gdGuideRevArea"
                emptyText="Earnings trends appear once trips are completed."
              />
            )}
          </div>

          <div className="gd-mdash-chart-box">
            <div className="gd-mdash-chart-hero">
              <div className="gd-mdash-chart-hero-stat">
                <strong>
                  {loading ? '—' : fmtCompact(bookingSeries.reduce((s, x) => s + x.value, 0))}
                </strong>
                <small>Monthly Trips</small>
              </div>
              <span className="gd-mdash-chip">Volume</span>
            </div>
            {loading ? (
              <div className="gd-mdash-chart-empty">Loading chart…</div>
            ) : (
              <ModernMultiBarChart
                data={bookingSeries}
                formatValue={(v) => `${v} bookings`}
                emptyText="No monthly trip volume yet."
              />
            )}
          </div>
        </div>
      </section>

      <div className="gd-mdash-grid-2">
        <div className="gd-mdash-stack">
          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">
                What&apos;s Working <span>· Recent Requests</span>
              </h2>
              <Link to="/guide/bookings" className="gd-mdash-chip">
                View all
              </Link>
            </div>
            <div className="gd-mdash-ranked">
              {bookings.length === 0 ? (
                <p className="gd-mdash-card-sub">No guide bookings yet.</p>
              ) : (
                bookings.slice(0, 5).map((b, i) => (
                  <Link to="/guide/bookings" className="gd-mdash-ranked-row" key={b._id || b.id}>
                    <span
                      className="gd-mdash-icon-dot"
                      style={{ background: DASH_PALETTE[i % DASH_PALETTE.length] }}
                    >
                      {String(b.tourist?.name || 'T')[0].toUpperCase()}
                    </span>
                    <div className="gd-mdash-ranked-copy">
                      <strong>{b.tourist?.name || bookingDisplayName(b)}</strong>
                      <small>{formatDashboardSideWhen(b.startDate || b.createdAt).date}</small>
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
                Trek <span>Comparison</span>
              </h2>
              <span className="gd-mdash-chip">{bookings.length} trips</span>
            </div>
            <ModernProgressList
              items={trekComparison}
              emptyText="Route breakdown appears after your first bookings."
            />
          </section>

          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">
                Guide Insights <span>· Key Ratios</span>
              </h2>
              <span className="gd-mdash-chip">{bookings.length} total</span>
            </div>
            <div className="gd-mdash-gauges">
              <ModernRingGauge
                label="Completion"
                subtitle={`${completed} completed`}
                pct={completionPct}
                color="#2f8f5b"
              />
              <ModernRingGauge
                label="Paid Trips"
                subtitle={`${paid} settled`}
                pct={paidPct}
                color="#3b82f6"
              />
              <ModernRingGauge
                label="Rating Score"
                subtitle={rating > 0 ? `${rating.toFixed(1)} / 5` : 'No reviews'}
                pct={ratingPct}
                color="#f59e0b"
              />
              <ModernRingGauge
                label="Pending Share"
                subtitle={`${pending} awaiting`}
                pct={pendingPct}
                color="#0d9488"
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
              <strong>{pending} awaiting approval</strong>
              <span>and {unpaidActive} booking(s) pending tourist payment.</span>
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
              <Link to="/guide/bookings" className="gd-mdash-alert-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#d97706' }}>
                  <CalendarCheck className="h-4 w-4" />
                </span>
                <div className="gd-mdash-alert-copy">
                  <strong>Booking requests</strong>
                  <span>Confirm or respond before tourists’ payment window expires.</span>
                </div>
                <span className="gd-mdash-alert-metric" style={{ color: '#d97706' }}>
                  {pending}
                </span>
              </Link>
              <Link to="/guide/availability" className="gd-mdash-alert-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#2f8f5b' }}>
                  <Calendar className="h-4 w-4" />
                </span>
                <div className="gd-mdash-alert-copy">
                  <strong>Calendar availability</strong>
                  <span>Keep open trekking dates updated so bookings match your schedule.</span>
                </div>
                <span className="gd-mdash-alert-metric" style={{ color: '#2f8f5b' }}>
                  {availableDays}d
                </span>
              </Link>
              <Link to="/guide/chat" className="gd-mdash-alert-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#3b82f6' }}>
                  <MessageSquare className="h-4 w-4" />
                </span>
                <div className="gd-mdash-alert-copy">
                  <strong>Traveller messages</strong>
                  <span>Answer gear, fitness, and meeting-point questions.</span>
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
              <Link to="/guide/availability" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#2f8f5b' }}>
                  <Calendar className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Block unavailable dates</strong>
                  <span>Prevent double bookings during peak trekking months.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#2f8f5b' }}>
                  Open
                </span>
              </Link>
              <Link to="/guide/analytics" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#3b82f6' }}>
                  <BarChart3 className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Track seasonal earnings</strong>
                  <span>See monthly NPR totals and popular trek routes.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#3b82f6' }}>
                  View
                </span>
              </Link>
              <Link to="/guide/policy" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#f59e0b' }}>
                  <Star className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Update cancellation policy</strong>
                  <span>Build traveller trust with clear refund windows.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#f59e0b' }}>
                  Edit
                </span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
