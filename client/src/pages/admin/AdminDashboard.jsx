import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import {
  Users,
  BookOpen,
  DollarSign,
  Building2,
  BadgeCheck,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import {
  AdmShell,
  AdmMast,
  AdmStat,
  formatWhen,
  toneForStatus,
  AdmBadge,
} from '../../components/admin/AdminPrimitives'
import {
  AdmBarChart,
  AdmDonutChart,
  AdmHBarChart,
  AdmLineChart,
  formatChartLabel,
} from '../../components/admin/AdminCharts'

export default function AdminDashboard() {
  const { token } = useAuth()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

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
  const monthly = useMemo(() => stats.monthly || [], [stats.monthly])
  const byRole = useMemo(() => stats.byRole || [], [stats.byRole])
  const byStatus = useMemo(() => stats.byStatus || [], [stats.byStatus])

  const dateParts = useMemo(() => {
    const d = new Date()
    const dayName = d.toLocaleDateString(undefined, { weekday: 'long' })
    const dayNum = d.toLocaleDateString(undefined, { day: 'numeric' })
    const monthName = d.toLocaleDateString(undefined, { month: 'long' })
    return { dayName, dayNum, monthName }
  }, [])

  return (
    <AdmShell>
      {/* Hello Mast - Authentic Nepal design system matching TouristDashboard */}
      <section className="gd-tdash-hello">
        {/* Top: Sharp rectangular date badge */}
        <div className="gd-tdash-hello-top">
          <div className="gd-tdash-date-badge" title="Today">
            <span className="gd-tdash-date-fg">
              <span className="gd-tdash-date-green">{dateParts.dayName}</span>
              <span className="gd-tdash-date-green">{dateParts.dayNum}</span>
              <span className="gd-tdash-date-blue">{dateParts.monthName}</span>
            </span>
          </div>
        </div>

        {/* Middle Main Row: Badge + Title on left, Action CTA on right */}
        <div className="gd-tdash-hello-main">
          <div className="gd-tdash-welcome-title-wrap">
            <div className="flex flex-col items-start gap-1">
              <span className="gd-desk-tag-badge">
                <ShieldCheck className="h-3 w-3 inline mr-1" />
                Administrator Operations Desk
              </span>
              <h1>Operations Dashboard</h1>
            </div>
          </div>

          <div className="gd-tdash-hello-cta">
            <button
              type="button"
              className="gd-tdash-plan-btn"
              onClick={load}
              disabled={loading}
              title="Refresh platform statistics"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Data</span>
            </button>
          </div>
        </div>

        {/* Bottom: Subtitle */}
        <div className="gd-tdash-hello-bottom">
          <span className="gd-tdash-hello-sub">
            Queues, marketplace health, platform analytics, and platform activity in one central desk.
          </span>
        </div>
      </section>

      {/* KPI Stats Strip - matching TouristDashboard 5-item format */}
      <div className="gd-tdash-stats">
        <Link to="/admin/users" className="gd-tdash-stat">
          <div>
            <b>{loading ? '—' : (stats.users ?? 0)}</b>
            <small>Total Users</small>
          </div>
          <i><Users className="h-4 w-4" /></i>
        </Link>
        <Link to="/admin/bookings" className="gd-tdash-stat is-blue">
          <div>
            <b>{loading ? '—' : (stats.bookings ?? 0)}</b>
            <small>Bookings</small>
          </div>
          <i><BookOpen className="h-4 w-4" /></i>
        </Link>
        <div className="gd-tdash-stat is-yellow">
          <div>
            <b style={{ fontSize: '1.18rem' }}>{loading ? '—' : `NPR ${Number(stats.revenue || 0).toLocaleString()}`}</b>
            <small>Revenue</small>
          </div>
          <i><DollarSign className="h-4 w-4" /></i>
        </div>
        <div className="gd-tdash-stat is-green">
          <div>
            <b>{loading ? '—' : ((stats.hotels || 0) + (stats.guides || 0) + (stats.activities || 0))}</b>
            <small>Listings</small>
          </div>
          <i><Building2 className="h-4 w-4" /></i>
        </div>
        <Link to="/admin/verifications" className="gd-tdash-stat is-purple">
          <div>
            <b>{loading ? '—' : (data?.queues?.verifications ?? 0)}</b>
            <small>Verifications</small>
          </div>
          <i><BadgeCheck className="h-4 w-4" /></i>
        </Link>
      </div>

      <div className="gd-adm-body">
        {loading ? (
          <p className="gd-adm-muted">Loading dashboard…</p>
        ) : (
          <>

            <div className="gd-adm-grid cols-2 gd-adm-charts-row" style={{ marginTop: 12 }}>
              <section className="gd-adm-panel">
                <h2>Bookings trend</h2>
                <p className="gd-adm-chart-caption">Monthly booking volume (last 12 months)</p>
                <AdmBarChart data={monthly} valueKey="count" barColor="var(--adm-mark)" />
              </section>

              <section className="gd-adm-panel">
                <h2>Revenue trend</h2>
                <p className="gd-adm-chart-caption">Completed booking value by month</p>
                <AdmLineChart
                  data={monthly}
                  valueKey="revenue"
                  strokeColor="var(--color-brand)"
                  formatValue={(v) => `NPR ${Number(v).toLocaleString()}`}
                />
              </section>
            </div>

            <div className="gd-adm-grid cols-3 gd-adm-charts-row" style={{ marginTop: 12 }}>
              <section className="gd-adm-panel">
                <h2>Users by role</h2>
                <p className="gd-adm-chart-caption">Platform account breakdown</p>
                <AdmDonutChart
                  data={byRole}
                  formatLabel={formatChartLabel}
                />
              </section>

              <section className="gd-adm-panel">
                <h2>Bookings by status</h2>
                <p className="gd-adm-chart-caption">Current booking pipeline</p>
                <AdmHBarChart
                  data={byStatus}
                  formatLabel={formatChartLabel}
                />
              </section>

              <section className="gd-adm-panel">
                <h2>Priority queues</h2>
                <div className="gd-adm-queue">
                  <Link to="/admin/payments">
                    <span>Payment management</span>
                    <strong>Open</strong>
                  </Link>
                  <Link to="/admin/verifications">
                    <span>Pending verifications</span>
                    <strong>{data?.queues?.verifications ?? 0}</strong>
                  </Link>
                  <Link to="/admin/support">
                    <span>Open support tickets</span>
                    <strong>{data?.queues?.support ?? 0}</strong>
                  </Link>
                  <Link to="/admin/reports">
                    <span>Open reports</span>
                    <strong>{data?.queues?.reports ?? 0}</strong>
                  </Link>
                  <Link to="/admin/contacts">
                    <span>New contact messages</span>
                    <strong>{data?.queues?.contacts ?? 0}</strong>
                  </Link>
                </div>
              </section>
            </div>

            <div className="gd-adm-grid cols-2" style={{ marginTop: 12 }}>
              <section className="gd-adm-panel">
                <h2>Recent users</h2>
                {(data?.recentUsers || []).map((u) => (
                  <div className="gd-adm-list-row" key={u.id}>
                    <div>
                      <strong>{u.name}</strong>
                      <div className="gd-adm-muted" style={{ padding: 0 }}>
                        {u.email}
                      </div>
                    </div>
                    <AdmBadge tone={toneForStatus(u.verificationStatus)}>
                      {u.role}
                    </AdmBadge>
                  </div>
                ))}
              </section>
              <section className="gd-adm-panel">
                <h2>Recent bookings</h2>
                {(data?.recentBookings || []).map((b) => {
                  const listing =
                    b.hotel?.name ||
                    b.guide?.name ||
                    b.activity?.name ||
                    b.package?.name ||
                    b.type
                  return (
                    <div className="gd-adm-list-row" key={b._id}>
                      <div>
                        <strong>{listing}</strong>
                        <div className="gd-adm-muted" style={{ padding: 0 }}>
                          {b.tourist?.name || 'Traveller'} · {formatWhen(b.createdAt)}
                        </div>
                      </div>
                      <AdmBadge tone={toneForStatus(b.status)}>
                        {b.status}
                      </AdmBadge>
                    </div>
                  )
                })}
              </section>
            </div>
          </>
        )}
      </div>
    </AdmShell>
  )
}
