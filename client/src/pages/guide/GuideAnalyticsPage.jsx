import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Banknote,
  BookOpen,
  Calendar,
  CheckCircle2,
  Star,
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
  in_progress: '#06b6d4',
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

export default function GuideAnalyticsPage() {
  const { token, user } = useAuth()
  const [stats, setStats] = useState(null)
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      const [anRes, bookRes] = await Promise.all([
        apiFetch('/api/guide/analytics', { token }),
        apiFetch('/api/guide/bookings', { token }),
      ])
      if (cancelled) return
      setStats(anRes.ok ? anRes.data?.stats || anRes.data || {} : {})
      setBookings(bookRes.ok ? listFrom(bookRes.data, ['items', 'bookings']) : [])
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [token])

  const totalBookings = stats?.bookings ?? stats?.totalBookings ?? bookings.length
  const availableDays = stats?.availableDays ?? 0
  const completed = stats?.completed ?? 0
  const revenue = stats?.revenue ?? stats?.earnings ?? 0
  const rating = Number(stats?.rating ?? user?.rating ?? 0)

  const monthly = useMemo(() => lastSixMonths(stats?.monthly), [stats])
  const revenueBars = useMemo(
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

  const trekDemand = useMemo(() => {
    const counts = {}
    bookings.forEach((b) => {
      const name = b.destination || b.title || 'Unspecified'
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
      if (others > 0) top.push({ label: 'Other treks', value: others, color: '#94a3b8' })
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
      <header className="gd-gan-head">
        <div>
          <p className="gd-gan-kicker">Guide analytics</p>
          <h1>Guide performance</h1>
          <p>Inquiries, utilization, and earnings from your live records.</p>
        </div>
        <Link to="/guide/bookings" className="gd-gan-cta">
          View bookings
        </Link>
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
            <b>{availableDays}</b>
            <small>Available Days</small>
          </div>
          <i>
            <Calendar className="h-4 w-4" />
          </i>
        </div>
        <div className="gd-gan-stat is-yellow">
          <div>
            <b>{rating > 0 ? rating.toFixed(1) : '—'}</b>
            <small>Guide Rating</small>
          </div>
          <i>
            <Star className="h-4 w-4" />
          </i>
        </div>
        <div className="gd-gan-stat is-green">
          <div>
            <b>{completed}</b>
            <small>Completed Treks</small>
          </div>
          <i>
            <CheckCircle2 className="h-4 w-4" />
          </i>
        </div>
        <div className="gd-gan-stat is-purple">
          <div>
            <b>{fmtMoney(revenue)}</b>
            <small>Total Earnings</small>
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
            <h2>Trek Guide Analytics & Utilization</h2>
            <p>Booking pipeline, monthly inquiries, and trek demand</p>
          </div>
        </div>
        <div className="gd-gan-grid">
          <article className="gd-gan-panel">
            <div className="gd-gan-panel-head">
              <div>
                <h3>Booking Pipeline</h3>
                <p>Inquiries and expedition status</p>
              </div>
              <span className="gd-gan-pill">{bookings.length} Total</span>
            </div>
            <div className="gd-gan-panel-body">
              <DashboardDonutChart
                data={pipeline}
                total={bookings.length}
                emptyLabel="No inquiries recorded yet"
              />
            </div>
          </article>
          <article className="gd-gan-panel">
            <div className="gd-gan-panel-head">
              <div>
                <h3>Monthly Inquiries Trend</h3>
                <p>Expedition volume over time</p>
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
                <h3>Expedition Popularity</h3>
                <p>Bookings by trekking region</p>
              </div>
            </div>
            <div className="gd-gan-panel-body">
              <DashboardDonutChart
                data={trekDemand}
                total={bookings.length}
                emptyLabel="No expeditions guided yet."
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
            <h2>Earnings trend</h2>
            <p>Completed-trip earnings by month</p>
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
                data={revenueBars}
                color="#3b82f6"
                formatValue={fmtNpr}
                emptyText="No completed trip earnings recorded yet."
              />
            </div>
          </article>
        </div>
      </section>
    </div>
  )
}
