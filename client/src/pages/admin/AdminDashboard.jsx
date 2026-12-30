import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import {
  AlertTriangle,
  BadgeCheck,
  BedDouble,
  Building2,
  CalendarDays,
  Coins,
  CreditCard,
  Flag,
  LifeBuoy,
  Mail,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { AdmShell, formatWhen } from '../../components/admin/AdminPrimitives'
import { formatChartLabel, formatMonthLabel } from '../../components/admin/AdminCharts'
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

export default function AdminDashboard() {
  const { token } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [range, setRange] = useState(6)

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data: res } = await apiFetch('/api/admin/stats', { token })
    setData(ok ? res : null)
    setLoading(false)
  }, [token])

  useEffect(() => {
    load()
  }, [load])

  const stats = data?.stats || {}
  const queues = data?.queues || {}
  const monthlyAll = useMemo(() => stats.monthly || [], [stats.monthly])
  const monthly = useMemo(() => monthlyAll.slice(-range), [monthlyAll, range])

  const revenueSeries = useMemo(
    () =>
      monthly.map((m) => ({
        label: formatMonthLabel(m),
        value: Number(m.revenue) || 0,
      })),
    [monthly]
  )

  const bookingSeries = useMemo(
    () =>
      monthly.map((m) => ({
        label: formatMonthLabel(m),
        value: Number(m.count) || 0,
      })),
    [monthly]
  )

  const byRole = useMemo(() => {
    const rows = stats.byRole || []
    const total = Math.max(
      1,
      rows.reduce((sum, r) => sum + (Number(r.count) || 0), 0)
    )
    return rows.map((r, i) => ({
      label: formatChartLabel(r._id || r.role),
      value: Number(r.count) || 0,
      display: fmtCompact(r.count),
      share: Math.round(((Number(r.count) || 0) / total) * 100),
      color: DASH_PALETTE[i % DASH_PALETTE.length],
    }))
  }, [stats.byRole])

  const byStatus = useMemo(() => {
    const rows = stats.byStatus || []
    const colorMap = {
      completed: '#2f8f5b',
      confirmed: '#0d9488',
      accepted: '#3b82f6',
      pending: '#f59e0b',
      requested: '#f59e0b',
      cancelled: '#e1574c',
      rejected: '#e1574c',
    }
    return rows.map((r) => {
      const key = String(r._id || r.status || 'other').toLowerCase()
      return {
        label: formatChartLabel(key),
        value: Number(r.count) || 0,
        color: colorMap[key] || '#7c3aed',
      }
    })
  }, [stats.byStatus])

  const statusCounts = useMemo(() => {
    const map = {}
    ;(stats.byStatus || []).forEach((r) => {
      map[String(r._id || r.status || '').toLowerCase()] = Number(r.count) || 0
    })
    return map
  }, [stats.byStatus])

  const totalBookings = Number(stats.bookings) || 0
  const totalUsers = Number(stats.users) || 0
  const totalListings =
    (Number(stats.hotels) || 0) +
    (Number(stats.guides) || 0) +
    (Number(stats.activities) || 0)
  const queueTotal =
    (Number(queues.verifications) || 0) +
    (Number(queues.support) || 0) +
    (Number(queues.reports) || 0) +
    (Number(queues.contacts) || 0)

  const periodRevenue = revenueSeries.reduce((sum, x) => sum + x.value, 0)
  const completionPct = totalBookings
    ? Math.round(((statusCounts.completed || 0) / totalBookings) * 100)
    : 0
  const pendingPct = totalBookings
    ? Math.round(
        (((statusCounts.pending || 0) + (statusCounts.requested || 0)) /
          totalBookings) *
          100
      )
    : 0
  const cancelPct = totalBookings
    ? Math.round(
        (((statusCounts.cancelled || 0) + (statusCounts.rejected || 0)) /
          totalBookings) *
          100
      )
    : 0
  const activeSharePct = totalListings
    ? Math.round(((Number(stats.hotels) || 0) / totalListings) * 100)
    : 0

  const recentBookings = data?.recentBookings || []
  const recentUsers = data?.recentUsers || []

  const alertRows = [
    {
      title: 'Pending provider verifications',
      sub: 'Review KYC documents before approving listings',
      count: Number(queues.verifications) || 0,
      to: '/admin/verifications',
      color: '#d97706',
      icon: BadgeCheck,
    },
    {
      title: 'Open support tickets',
      sub: 'Respond to traveller and host inquiries',
      count: Number(queues.support) || 0,
      to: '/admin/support',
      color: '#3b82f6',
      icon: LifeBuoy,
    },
    {
      title: 'Open reports',
      sub: 'Investigate flagged listings or users',
      count: Number(queues.reports) || 0,
      to: '/admin/reports',
      color: '#e1574c',
      icon: Flag,
    },
    {
      title: 'New contact messages',
      sub: 'Public contact form messages awaiting reply',
      count: Number(queues.contacts) || 0,
      to: '/admin/contacts',
      color: '#0d9488',
      icon: Mail,
    },
  ]

  const recommendations = [
    queues.verifications > 0
      ? {
          title: 'Clear pending KYC queue',
          sub: `${queues.verifications} provider(s) awaiting review.`,
          metric: `${queues.verifications} open`,
          to: '/admin/verifications',
          color: '#2f8f5b',
          icon: BadgeCheck,
        }
      : {
          title: 'All verifications up to date',
          sub: 'No providers waiting for KYC approval right now.',
          metric: 'Done',
          to: '/admin/verifications',
          color: '#2f8f5b',
          icon: BadgeCheck,
        },
    {
      title: 'Inspect payments & refunds',
      sub: 'Reconcile Khalti transactions and pending refunds.',
      metric: 'Open',
      to: '/admin/payments',
      color: '#3b82f6',
      icon: CreditCard,
    },
    {
      title: 'Manage catalog listings',
      sub: `${totalListings} hotels, guides, and activities listed.`,
      metric: `${totalListings} total`,
      to: '/admin/listings',
      color: '#d97706',
      icon: Building2,
    },
    {
      title: 'Audit user accounts',
      sub: `${totalUsers} registered users across all roles.`,
      metric: `${totalUsers} users`,
      to: '/admin/users',
      color: '#7c3aed',
      icon: Users,
    },
  ]

  return (
    <AdmShell>
      <div className="gd-mdash">
        <ModernDashHeader
          icon={ShieldCheck}
          titleBold="Operations"
          titleLight="Dashboard"
          subtitle="Platform revenue, booking health, priority queues, and live marketplace insights."
          cta={
            <button
              type="button"
              className="gd-mdash-cta"
              onClick={load}
              disabled={loading}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          }
        />

        {/* 5-Card KPI Strip */}
        <div className="gd-mdash-kpis is-five">
          <ModernKpiCard
            icon={Coins}
            tone="green"
            label="Total Revenue"
            value={loading ? '—' : fmtNprCompact(stats.revenue)}
            delta={
              loading
                ? null
                : Number(stats.revenue) >= 10_000
                  ? fmtNpr(stats.revenue)
                  : Number(stats.revenue) > 0
                    ? `${statusCounts.completed || 0} completed`
                    : 'NPR 0'
            }
            deltaTone={Number(stats.revenue) > 0 ? 'good' : 'muted'}
            caption="completed value"
            to="/admin/payments"
          />
          <ModernKpiCard
            icon={CalendarDays}
            tone="blue"
            label="Total Bookings"
            value={loading ? '—' : fmtCompact(totalBookings)}
            delta={loading ? null : `${completionPct}%`}
            deltaTone="good"
            caption="completed"
            to="/admin/bookings"
          />
          <ModernKpiCard
            icon={Users}
            tone="amber"
            label="Total Users"
            value={loading ? '—' : fmtCompact(totalUsers)}
            delta={loading ? null : `${stats.hotels || 0} hotels`}
            deltaTone="muted"
            caption="accounts"
            to="/admin/users"
          />
          <ModernKpiCard
            icon={BedDouble}
            tone="purple"
            label="Total Listings"
            value={loading ? '—' : fmtCompact(totalListings)}
            delta={loading ? null : `${stats.guides || 0} guides`}
            deltaTone="muted"
            caption={`${stats.activities || 0} activities`}
            to="/admin/listings"
          />
          <ModernKpiCard
            icon={Flag}
            tone="emerald"
            label="Priority Queues"
            value={loading ? '—' : fmtCompact(queueTotal)}
            delta={
              loading
                ? null
                : queueTotal > 0
                  ? `${queues.verifications ?? 0} KYC`
                  : 'All clear'
            }
            deltaTone={queueTotal > 0 ? 'warn' : 'good'}
            caption="awaiting action"
            to="/admin/verifications"
          />
        </div>

        {/* Performance Overview */}
        <section className="gd-mdash-card">
          <div className="gd-mdash-card-head">
            <div className="gd-mdash-card-title-group">
              <h2 className="gd-mdash-card-title">
                Performance <span>Overview</span>
              </h2>
            </div>
            <div className="gd-mdash-seg" role="tablist" aria-label="Time range">
              {[6, 12].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="tab"
                  aria-selected={range === n}
                  className={range === n ? 'is-selected' : ''}
                  onClick={() => setRange(n)}
                >
                  Last {n}M
                </button>
              ))}
            </div>
          </div>

          <div className="gd-mdash-overview-grid">
            <div className="gd-mdash-chart-box">
              <div className="gd-mdash-chart-hero">
                <div className="gd-mdash-chart-hero-stat">
                  <strong>{loading ? '—' : fmtNprCompact(periodRevenue)}</strong>
                  <small>Revenue · Last {range} months</small>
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
                  gradientId="gdAdminRevArea"
                />
              )}
            </div>

            <div className="gd-mdash-chart-box">
              <div className="gd-mdash-chart-hero">
                <div className="gd-mdash-chart-hero-stat">
                  <strong>
                    {loading
                      ? '—'
                      : fmtCompact(bookingSeries.reduce((s, x) => s + x.value, 0))}
                  </strong>
                  <small>Bookings · Last {range} months</small>
                </div>
                <span className="gd-mdash-chip">Volume</span>
              </div>
              {loading ? (
                <div className="gd-mdash-chart-empty">Loading chart…</div>
              ) : (
                <ModernMultiBarChart
                  data={bookingSeries}
                  formatValue={(v) => `${v} bookings`}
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
                <div>
                  <h2 className="gd-mdash-card-title">
                    What&apos;s Working <span>· Recent Bookings</span>
                  </h2>
                </div>
                <Link to="/admin/bookings" className="gd-mdash-chip">
                  View all
                </Link>
              </div>
              <div className="gd-mdash-ranked">
                {recentBookings.length === 0 ? (
                  <p className="gd-mdash-card-sub">No recent bookings yet.</p>
                ) : (
                  recentBookings.slice(0, 5).map((b, i) => {
                    const listing =
                      b.hotel?.name ||
                      b.guide?.name ||
                      b.activity?.name ||
                      b.package?.name ||
                      b.title ||
                      b.type
                    return (
                      <Link
                        to="/admin/bookings"
                        className="gd-mdash-ranked-row"
                        key={b._id}
                      >
                        <span
                          className="gd-mdash-icon-dot"
                          style={{
                            background: DASH_PALETTE[i % DASH_PALETTE.length],
                          }}
                          aria-hidden="true"
                        >
                          {String(listing || 'B')[0].toUpperCase()}
                        </span>
                        <div className="gd-mdash-ranked-copy">
                          <strong>{listing}</strong>
                          <small>
                            {b.tourist?.name || 'Traveller'} · {formatWhen(b.createdAt)}
                          </small>
                        </div>
                        <span className="gd-mdash-ranked-val">
                          {fmtNprCompact(b.totalAmount || 0)}
                        </span>
                        <span className="gd-mdash-ranked-tag">
                          {formatChartLabel(b.status)}
                        </span>
                      </Link>
                    )
                  })
                )}
              </div>
            </section>

            <section className="gd-mdash-card">
              <div className="gd-mdash-card-head">
                <h2 className="gd-mdash-card-title">
                  Users by Role <span>Comparison</span>
                </h2>
                <Link to="/admin/users" className="gd-mdash-chip">
                  {totalUsers} users
                </Link>
              </div>
              <ModernProgressList items={byRole} emptyText="No user breakdown yet." />
            </section>

            <section className="gd-mdash-card">
              <div className="gd-mdash-card-head">
                <h2 className="gd-mdash-card-title">
                  Platform Insights <span>· Key Ratios</span>
                </h2>
                <span className="gd-mdash-chip">{totalListings} listings</span>
              </div>
              <div className="gd-mdash-gauges">
                <ModernRingGauge
                  label="Completion Rate"
                  subtitle={`${statusCounts.completed || 0} completed`}
                  pct={completionPct}
                  color="#2f8f5b"
                />
                <ModernRingGauge
                  label="Pending Queue"
                  subtitle={`${(statusCounts.pending || 0) + (statusCounts.requested || 0)} awaiting`}
                  pct={pendingPct}
                  color="#f59e0b"
                />
                <ModernRingGauge
                  label="Cancel / Reject"
                  subtitle={`${(statusCounts.cancelled || 0) + (statusCounts.rejected || 0)} closed`}
                  pct={cancelPct}
                  color="#e1574c"
                />
                <ModernRingGauge
                  label="Hotels Share"
                  subtitle={`${stats.hotels || 0} of ${totalListings}`}
                  pct={activeSharePct}
                  color="#3b82f6"
                />
              </div>

              {recentUsers.length > 0 ? (
                <div className="gd-mdash-ranked" style={{ marginTop: 4 }}>
                  {recentUsers.slice(0, 3).map((u, i) => (
                    <div className="gd-mdash-ranked-row" key={u.id}>
                      <span
                        className="gd-mdash-icon-dot"
                        style={{
                          background: DASH_PALETTE[(i + 1) % DASH_PALETTE.length],
                        }}
                      >
                        {String(u.name || 'U')[0].toUpperCase()}
                      </span>
                      <div className="gd-mdash-ranked-copy">
                        <strong>{u.name}</strong>
                        <small>{u.email}</small>
                      </div>
                      <span className="gd-mdash-ranked-tag">
                        {formatChartLabel(u.role)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          </div>

          <div className="gd-mdash-stack">
            <section className="gd-mdash-card">
              <div className="gd-mdash-card-head">
                <div className="gd-mdash-card-title-group">
                  <h2 className="gd-mdash-card-title">What Needs Attention</h2>
                  <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
                </div>
                <span className="gd-mdash-chip gd-mdash-chip--warn">
                  {pendingPct}% pending
                </span>
              </div>
              <div className="gd-mdash-callout">
                <strong>
                  {(statusCounts.pending || 0) + (statusCounts.requested || 0)} pending
                </strong>
                <span>
                  and {(statusCounts.cancelled || 0) + (statusCounts.rejected || 0)}{' '}
                  cancelled/rejected out of {totalBookings} total bookings.
                </span>
              </div>
              <ModernMultiBarChart
                data={byStatus}
                height={180}
                formatValue={(v) => `${v} bookings`}
                emptyText="No booking status data yet."
              />
            </section>

            <section className="gd-mdash-card">
              <div className="gd-mdash-card-head">
                <h2 className="gd-mdash-card-title">Priority Alerts</h2>
                <span
                  className={`gd-mdash-chip ${
                    queueTotal > 0 ? 'gd-mdash-chip--danger' : 'gd-mdash-chip--good'
                  }`}
                >
                  {queueTotal} open
                </span>
              </div>
              <div className="gd-mdash-alerts">
                {alertRows.map((item) => {
                  const Icon = item.icon
                  return (
                    <Link to={item.to} className="gd-mdash-alert-row" key={item.title}>
                      <span
                        className="gd-mdash-sq-icon"
                        style={{ background: item.color }}
                        aria-hidden="true"
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="gd-mdash-alert-copy">
                        <strong>{item.title}</strong>
                        <span>{item.sub}</span>
                      </div>
                      <span
                        className="gd-mdash-alert-metric"
                        style={{ color: item.count > 0 ? item.color : undefined }}
                      >
                        {item.count}
                      </span>
                    </Link>
                  )
                })}
              </div>
            </section>
            <section className="gd-mdash-card">
              <div className="gd-mdash-card-head">
                <h2 className="gd-mdash-card-title">Recommendations</h2>
                <span className="gd-mdash-chip gd-mdash-chip--good">Live</span>
              </div>
              <div className="gd-mdash-recs">
                {recommendations.map((rec) => {
                  const Icon = rec.icon
                  return (
                    <Link to={rec.to} className="gd-mdash-rec-row" key={rec.title}>
                      <span
                        className="gd-mdash-sq-icon"
                        style={{ background: rec.color }}
                        aria-hidden="true"
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="gd-mdash-rec-copy">
                        <strong>{rec.title}</strong>
                        <span>{rec.sub}</span>
                      </div>
                      <span
                        className="gd-mdash-rec-metric"
                        style={{ color: rec.color }}
                      >
                        {rec.metric}
                      </span>
                    </Link>
                  )
                })}
              </div>
            </section>
          </div>
        </div>
      </div>
    </AdmShell>
  )
}
