import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Banknote,
  BookOpen,
  CheckCircle2,
  Mountain,
  Package,
  TrendingUp,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import {
  DashboardBarChart,
  DashboardDonutChart,
  fmtMoney,
} from '../../components/dashboard/DashCharts'
import {
  ModernAreaChart,
  fmtNpr,
} from '../../components/dashboard/ModernDashboard'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const STATUS_COLORS = {
  pending: '#f59e0b',
  confirmed: '#10b981',
  completed: '#3b82f6',
  cancelled: '#ef4444',
  rejected: '#f97316',
  accepted: '#06b6d4',
}

function listFrom(data, keys = ['items']) {
  if (!data) return []
  if (Array.isArray(data)) return data
  for (const k of keys) {
    if (Array.isArray(data[k])) return data[k]
  }
  return []
}

function lastSixMonths(monthly) {
  const now = new Date()
  return Array.from({ length: 6 }, (_, idx) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1)
    const hit = (Array.isArray(monthly) ? monthly : []).find(
      (row) =>
        Number(row?._id?.y) === date.getFullYear() &&
        Number(row?._id?.m) === date.getMonth() + 1
    )
    return {
      label: MONTHS[date.getMonth()],
      value: Number(hit?.count) || 0,
      revenue: Number(hit?.revenue) || 0,
    }
  })
}

export default function ProviderAnalyticsPage() {
  const { token } = useAuth()
  const [stats, setStats] = useState(null)
  const [bookings, setBookings] = useState([])
  const [packagesCount, setPackagesCount] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      const [anRes, bookRes, pkgRes] = await Promise.all([
        apiFetch('/api/provider/analytics', { token }),
        apiFetch('/api/provider/bookings', { token }),
        apiFetch('/api/provider/packages', { token }),
      ])
      if (cancelled) return
      setStats(anRes.ok ? anRes.data?.stats || anRes.data || {} : {})
      setBookings(bookRes.ok ? listFrom(bookRes.data, ['items', 'bookings']) : [])
      setPackagesCount(pkgRes.ok ? listFrom(pkgRes.data, ['items', 'packages']).length : 0)
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [token])

  const totalBookings = stats?.bookings ?? bookings.length
  const activitiesCount = stats?.activities ?? 0
  const completed = stats?.completed ?? 0
  const revenue = stats?.revenue ?? 0

  const monthly = useMemo(() => lastSixMonths(stats?.monthly), [stats])
  const revenueSeries = useMemo(
    () => monthly.map((row) => ({ label: row.label, value: row.revenue })),
    [monthly]
  )

  const pipeline = useMemo(() => {
    if (!bookings.length) return []
    const counts = {}
    bookings.forEach((b) => {
      const key = String(b.status || 'pending').toLowerCase()
      counts[key] = (counts[key] || 0) + 1
    })
    return Object.entries(counts).map(([key, value]) => ({
      label: key.charAt(0).toUpperCase() + key.slice(1).replace(/_/g, ' '),
      value,
      color: STATUS_COLORS[key] || '#8b5cf6',
    }))
  }, [bookings])

  const listingDemand = useMemo(() => {
    const counts = {}
    bookings.forEach((b) => {
      const name = b.activity?.name || b.package?.name || b.title || 'Unspecified'
      counts[name] = (counts[name] || 0) + 1
    })
    const colors = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4']
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1])
    if (entries.length > 5) {
      const top = entries.slice(0, 5).map(([label, value], i) => ({
        label,
        value,
        color: colors[i % colors.length],
      }))
      const others = entries.slice(5).reduce((sum, [, count]) => sum + count, 0)
      if (others > 0) top.push({ label: 'Other listings', value: others, color: '#94a3b8' })
      return top
    }
    return entries.map(([label, value], i) => ({
      label,
      value,
      color: colors[i % colors.length],
    }))
  }, [bookings])

  if (loading) {
    return (
      <div className="gd-gan">
        <p className="gd-gan-empty">Loading analytics...</p>
      </div>
    )
  }

  return (
    <div className="gd-gan">
      <header className="gd-guide-bookings-mast">
        <div>
          <span className="gd-guide-bookings-kicker">Provider analytics</span>
          <h1>Activity performance</h1>
          <p>Bookings, revenue, and demand across your activities and packages.</p>
        </div>
        <div className="gd-guide-bookings-mast-actions">
          <Link to="/provider/bookings" className="gd-gan-cta">
            View bookings
          </Link>
        </div>
      </header>

      <div className="gd-gan-stats">
        <div className="gd-gan-stat">
          <div>
            <b>{totalBookings}</b>
            <small>Total Bookings</small>
          </div>
          <i>
            <BookOpen className="h-4 w-4" />
          </i>
        </div>
        <div className="gd-gan-stat is-blue">
          <div>
            <b>{activitiesCount}</b>
            <small>Activities</small>
          </div>
          <i>
            <Mountain className="h-4 w-4" />
          </i>
        </div>
        <div className="gd-gan-stat is-yellow">
          <div>
            <b>{packagesCount}</b>
            <small>Packages</small>
          </div>
          <i>
            <Package className="h-4 w-4" />
          </i>
        </div>
        <div className="gd-gan-stat is-green">
          <div>
            <b>{completed}</b>
            <small>Completed</small>
          </div>
          <i>
            <CheckCircle2 className="h-4 w-4" />
          </i>
        </div>
        <div className="gd-gan-stat is-purple">
          <div>
            <b>{fmtMoney(revenue)}</b>
            <small>Total Revenue</small>
          </div>
          <i>
            <Banknote className="h-4 w-4" />
          </i>
        </div>
      </div>

      <section className="gd-gan-sec">
        <div className="gd-gan-sec-head">
          <div className="gd-gan-sec-icon">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <h2>Booking & Listing Insights</h2>
            <p>Status breakdown, monthly volume, and top booked listings</p>
          </div>
        </div>
        <div className="gd-gan-grid">
          <article className="gd-gan-panel">
            <div className="gd-gan-panel-head">
              <div>
                <h3>Booking Pipeline</h3>
                <p>Status across all bookings</p>
              </div>
              <span className="gd-gan-pill">{bookings.length} Total</span>
            </div>
            <div className="gd-gan-panel-body">
              <DashboardDonutChart
                data={pipeline}
                total={bookings.length}
                emptyLabel="No bookings recorded yet"
              />
            </div>
          </article>
          <article className="gd-gan-panel">
            <div className="gd-gan-panel-head">
              <div>
                <h3>Monthly Bookings</h3>
                <p>Activity volume over time</p>
              </div>
              <span className="gd-gan-pill">Last 6 months</span>
            </div>
            <div className="gd-gan-panel-body">
              <DashboardBarChart data={monthly} />
            </div>
          </article>
          <article className="gd-gan-panel">
            <div className="gd-gan-panel-head">
              <div>
                <h3>Listing Demand</h3>
                <p>Most booked activities & packages</p>
              </div>
            </div>
            <div className="gd-gan-panel-body">
              <DashboardDonutChart
                data={listingDemand}
                total={bookings.length}
                emptyLabel="No listing bookings yet."
              />
            </div>
          </article>
        </div>
      </section>

      <section className="gd-gan-sec">
        <div className="gd-gan-sec-head">
          <div className="gd-gan-sec-icon">
            <Banknote className="h-4 w-4" />
          </div>
          <div>
            <h2>Revenue trend</h2>
            <p>Booking revenue by month</p>
          </div>
        </div>
        <div className="gd-gan-grid is-one">
          <article className="gd-gan-panel">
            <div className="gd-gan-panel-head">
              <div>
                <h3>Revenue Trend</h3>
                <p>Earnings by month</p>
              </div>
              <span className="gd-gan-pill">Last 6 months</span>
            </div>
            <div className="gd-gan-panel-body gd-gan-panel-body--wide">
              <ModernAreaChart
                data={revenueSeries}
                color="#3b82f6"
                formatValue={fmtNpr}
                emptyText="No revenue recorded yet."
              />
            </div>
          </article>
        </div>
      </section>
    </div>
  )
}
