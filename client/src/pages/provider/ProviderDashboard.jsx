import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  Compass,
  FileText,
  MessageSquare,
  Package,
  ShieldCheck,
  Sparkles,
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

export default function ProviderDashboard() {
  const { token, user } = useAuth()
  const [bookings, setBookings] = useState([])
  const [activities, setActivities] = useState([])
  const [packages, setPackages] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      const [bookRes, actRes, pkgRes, anRes] = await Promise.all([
        apiFetch('/api/provider/bookings', { token }),
        apiFetch('/api/provider/activities', { token }),
        apiFetch('/api/provider/packages', { token }),
        apiFetch('/api/provider/analytics', { token }),
      ])
      if (cancelled) return
      setBookings(bookRes.ok ? listFrom(bookRes.data, ['items', 'bookings']) : [])
      setActivities(actRes.ok ? listFrom(actRes.data, ['items', 'activities']) : [])
      setPackages(pkgRes.ok ? listFrom(pkgRes.data, ['items']) : [])
      setAnalytics(anRes.ok ? anRes.data?.stats || anRes.data : null)
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [token])

  const verification = user?.verificationStatus
  const totalB = analytics?.bookings ?? bookings.length
  const activityCount = analytics?.activities ?? activities.length
  const packageCount = packages.length
  const totalCatalog = activityCount + packageCount
  const pending = bookings.filter((b) =>
    ['pending', 'requested'].includes(String(b.status || '').toLowerCase())
  ).length
  const completed =
    analytics?.completed ??
    bookings.filter((b) => String(b.status || '').toLowerCase() === 'completed').length
  const confirmed = bookings.filter((b) =>
    ['confirmed', 'accepted'].includes(String(b.status || '').toLowerCase())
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
  const revenue = analytics?.revenue ?? 0

  const pkgBookings = bookings.filter((b) => b.type === 'package').length
  const actBookings = bookings.filter((b) => b.type === 'activity').length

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

  const listingComparison = useMemo(() => {
    const counts = new Map()
    bookings.forEach((b) => {
      const name =
        b.package?.name || b.activity?.name || bookingDisplayName(b) || 'Listing'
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

  const bLen = Math.max(1, bookings.length)
  const completionPct = bookings.length ? Math.round((completed / bLen) * 100) : 0
  const paidPct = bookings.length ? Math.round((paid / bLen) * 100) : 0
  const pkgSharePct = bookings.length ? Math.round((pkgBookings / bLen) * 100) : 0
  const actSharePct = bookings.length ? Math.round((actBookings / bLen) * 100) : 0

  return (
    <div className="gd-mdash">
      <ModernDashHeader
        icon={Compass}
        titleBold={user?.businessName || user?.name || 'Provider'}
        titleLight="Dashboard"
        subtitle="Activities, tour packages, traveller bookings, and NPR revenue overview."
        secondaryAction={
          <Link to="/provider/ai" className="gd-mdash-cta gd-mdash-cta--ghost">
            <Sparkles className="h-3.5 w-3.5" />
            Ask AI
          </Link>
        }
        cta={
          <Link
            to={pending > 0 ? '/provider/bookings' : '/provider/activities'}
            className={`gd-mdash-cta ${pending > 0 ? 'gd-mdash-cta--warn' : ''}`}
          >
            {pending > 0 ? `${pending} pending review` : 'Manage activities'}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {verification && verification !== 'verified' ? (
        <div className="gd-mdash-banner">
          <div>
            <strong>
              {verification === 'pending'
                ? 'Awaiting admin verification'
                : verification === 'rejected'
                  ? 'Verification rejected'
                  : verification === 'none'
                    ? 'KYC verification documents have not been submitted yet'
                    : `Account status: ${verification}`}
            </strong>
            <span>
              {verification === 'pending'
                ? 'Your KYC documents stay in review until an admin approves your account.'
                : 'Upload your citizenship photo and business document on KYC Verify to go live.'}
            </span>
          </div>
          <Link to="/provider/kyc" className="gd-mdash-cta gd-mdash-cta--warn">
            <ShieldCheck className="h-3.5 w-3.5" />
            KYC Verify
          </Link>
        </div>
      ) : null}

      <div className="gd-mdash-kpis">
        <ModernKpiCard
          label="Total Revenue"
          value={loading ? '—' : fmtNprCompact(revenue)}
          delta={loading ? null : `${paid} paid`}
          deltaTone="good"
          caption={fmtNpr(revenue)}
          to="/provider/bookings"
        />
        <ModernKpiCard
          label="Total Bookings"
          value={loading ? '—' : fmtCompact(totalB)}
          delta={loading ? null : pending > 0 ? `${pending} pending` : 'Up to date'}
          deltaTone={pending > 0 ? 'warn' : 'good'}
          caption={`${completed} completed`}
          to="/provider/bookings"
        />
        <ModernKpiCard
          label="Activities"
          value={loading ? '—' : fmtCompact(activityCount)}
          delta={loading ? null : `${actBookings} bookings`}
          deltaTone="muted"
          caption="Individual experiences listed"
          to="/provider/activities"
        />
        <ModernKpiCard
          label="Packages"
          value={loading ? '—' : fmtCompact(packageCount)}
          delta={loading ? null : `${pkgBookings} bookings`}
          deltaTone="muted"
          caption={`${totalCatalog} total catalog items`}
          to="/provider/packages"
        />
      </div>

      <section className="gd-mdash-card">
        <div className="gd-mdash-card-head">
          <h2 className="gd-mdash-card-title">
            Performance <span>Overview</span>
          </h2>
          <Link to="/provider/bookings" className="gd-mdash-chip">
            All bookings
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
                gradientId="gdProvRevArea"
                emptyText="Revenue trends appear once travellers complete bookings."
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

      <div className="gd-mdash-grid-2">
        <div className="gd-mdash-stack">
          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">
                What&apos;s Working <span>· Recent Bookings</span>
              </h2>
              <Link to="/provider/bookings" className="gd-mdash-chip">
                View all
              </Link>
            </div>
            <div className="gd-mdash-ranked">
              {bookings.length === 0 ? (
                <p className="gd-mdash-card-sub">No bookings yet.</p>
              ) : (
                bookings.slice(0, 5).map((b) => (
                  <Link to="/provider/bookings" className="gd-mdash-ranked-row" key={b._id || b.id}>
                    <span
                      className="gd-mdash-icon-dot"
                      style={{ background: b.type === 'package' ? '#7c3aed' : '#3b82f6' }}
                    >
                      {b.type === 'package' ? 'P' : 'A'}
                    </span>
                    <div className="gd-mdash-ranked-copy">
                      <strong>{bookingDisplayName(b)}</strong>
                      <small>
                        {b.tourist?.name || 'Traveller'} · {formatDashboardSideWhen(b.createdAt).date}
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
                Top Listings <span>Comparison</span>
              </h2>
              <span className="gd-mdash-chip">{totalCatalog} listed</span>
            </div>
            <ModernProgressList
              items={listingComparison}
              emptyText="Listing performance comparisons appear after bookings come in."
            />
          </section>

          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">
                Provider Insights <span>· Key Ratios</span>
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
                label="Paid Bookings"
                subtitle={`${paid} settled`}
                pct={paidPct}
                color="#3b82f6"
              />
              <ModernRingGauge
                label="Package Share"
                subtitle={`${pkgBookings} bookings`}
                pct={pkgSharePct}
                color="#7c3aed"
              />
              <ModernRingGauge
                label="Activity Share"
                subtitle={`${actBookings} bookings`}
                pct={actSharePct}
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
              <strong>{pending} pending review</strong>
              <span>and {unpaidActive} booking(s) awaiting Khalti payment.</span>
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
              <Link to="/provider/bookings" className="gd-mdash-alert-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#d97706' }}>
                  <CalendarCheck className="h-4 w-4" />
                </span>
                <div className="gd-mdash-alert-copy">
                  <strong>Pending booking requests</strong>
                  <span>Accept requests promptly before payment timers expire.</span>
                </div>
                <span className="gd-mdash-alert-metric" style={{ color: '#d97706' }}>
                  {pending}
                </span>
              </Link>
              <Link to="/provider/chat" className="gd-mdash-alert-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#3b82f6' }}>
                  <MessageSquare className="h-4 w-4" />
                </span>
                <div className="gd-mdash-alert-copy">
                  <strong>Traveller inbox</strong>
                  <span>Activity and package chats are tagged so you know the source.</span>
                </div>
                <span className="gd-mdash-alert-metric" style={{ color: '#3b82f6' }}>
                  Chat
                </span>
              </Link>
              <Link to="/provider/packages" className="gd-mdash-alert-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#7c3aed' }}>
                  <Package className="h-4 w-4" />
                </span>
                <div className="gd-mdash-alert-copy">
                  <strong>Tour packages catalog</strong>
                  <span>{packageCount} package(s) available for booking.</span>
                </div>
                <span className="gd-mdash-alert-metric" style={{ color: '#7c3aed' }}>
                  {packageCount}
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
              <Link to="/provider/activities" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#3b82f6' }}>
                  <Compass className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Update activity time slots</strong>
                  <span>Accurate capacity prevents booking conflicts.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#3b82f6' }}>
                  Edit
                </span>
              </Link>
              <Link to="/provider/packages" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#7c3aed' }}>
                  <Package className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Publish full day-by-day itineraries</strong>
                  <span>Detailed packages convert more travellers.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#7c3aed' }}>
                  Open
                </span>
              </Link>
              <Link to="/provider/policy" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#2f8f5b' }}>
                  <FileText className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Review cancellation policy</strong>
                  <span>Keep refund terms clear for both activities and packages.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#2f8f5b' }}>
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
