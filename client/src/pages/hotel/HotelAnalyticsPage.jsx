import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Banknote,
  BedDouble,
  BookOpen,
  CheckCircle2,
  TrendingUp,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import {
  DashboardBarChart,
  DashboardDonutChart,
  fmtMoney,
} from '../../components/dashboard/DashCharts'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const STATUS_COLORS = {
  pending: '#f59e0b',
  confirmed: '#10b981',
  completed: '#3b82f6',
  cancelled: '#ef4444',
  checked_in: '#06b6d4',
  checked_out: '#8b5cf6',
  rejected: '#f97316',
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

function OccupancyRing({ pct }) {
  const size = 130
  const strokeWidth = 10
  const r = (size - strokeWidth) / 2
  const circ = 2 * Math.PI * r
  const hasPct = pct != null && Number.isFinite(Number(pct))
  const value = hasPct ? Math.min(Number(pct), 100) : 0
  const dash = ((value / 100) * circ).toFixed(2)
  const cx = size / 2
  const cy = size / 2
  const color = !hasPct ? '#94a3b8' : value >= 70 ? '#10b981' : value >= 40 ? '#f59e0b' : '#3b82f6'
  return (
    <div className="gd-han-ring">
      <svg width={size} height={size} role="img" aria-label="Occupancy ring">
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.08}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={cx}
          cy={cy}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`}
          transform={`rotate(-90 ${cx} ${cy})`}
        />
        <text x={cx} y={cy - 2} textAnchor="middle" className="gd-han-ring-val" style={{ fill: color }}>
          {hasPct ? `${value}%` : '—'}
        </text>
        <text x={cx} y={cy + 15} textAnchor="middle" className="gd-han-ring-sub">
          occupancy
        </text>
      </svg>
    </div>
  )
}

export default function HotelAnalyticsPage() {
  const { token } = useAuth()
  const [stats, setStats] = useState(null)
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      const [anRes, bookRes] = await Promise.all([
        apiFetch('/api/hotel/analytics', { token }),
        apiFetch('/api/hotel/bookings', { token }),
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

  const occupancy = stats?.occupancy == null ? null : Math.min(100, Number(stats.occupancy))
  const totalBookings = stats?.totalBookings ?? bookings.length
  const rooms = stats?.rooms ?? 0
  const completed = stats?.completed ?? 0
  const revenue = stats?.revenue ?? 0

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
      color: STATUS_COLORS[key] || '#64748b',
    }))
  }, [bookings])

  const roomDemand = useMemo(() => {
    const rows = Array.isArray(stats?.roomPopularity) ? stats.roomPopularity : []
    if (rows.length) {
      return rows.slice(0, 6).map((row, i) => ({
        label: row.name || `Room ${i + 1}`,
        value: Number(row.count) || 0,
        color: ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4'][i % 6],
      }))
    }
    const counts = {}
    bookings.forEach((b) => {
      const name = b.roomName || b.room?.name || 'Unspecified'
      counts[name] = (counts[name] || 0) + 1
    })
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([label, value], i) => ({
        label,
        value,
        color: ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4'][i % 6],
      }))
  }, [stats, bookings])

  if (loading) {
    return (
      <div className="gd-han">
        <p className="gd-han-empty">Loading analytics...</p>
      </div>
    )
  }

  return (
    <div className="gd-han">
      <header className="gd-guide-bookings-mast">
        <div>
          <span className="gd-guide-bookings-kicker">Hotel analytics</span>
          <h1>Property performance</h1>
          <p>Occupancy, bookings, revenue, and room demand from your live records.</p>
        </div>
        <div className="gd-guide-bookings-mast-actions">
          <Link to="/hotel/bookings" className="gd-han-cta">
            View bookings
          </Link>
        </div>
      </header>

      <div className="gd-han-stats">
        <div className="gd-han-stat">
          <div>
            <b>{totalBookings}</b>
            <small>Total Bookings</small>
          </div>
          <i>
            <BookOpen className="h-4 w-4" />
          </i>
        </div>
        <div className="gd-han-stat is-blue">
          <div>
            <b>{rooms}</b>
            <small>Rooms Listed</small>
          </div>
          <i>
            <BedDouble className="h-4 w-4" />
          </i>
        </div>
        <div className="gd-han-stat is-yellow">
          <div>
            <b>{occupancy == null ? '—' : `${occupancy}%`}</b>
            <small>Occupancy Rate</small>
          </div>
          <i>
            <TrendingUp className="h-4 w-4" />
          </i>
        </div>
        <div className="gd-han-stat is-green">
          <div>
            <b>{completed}</b>
            <small>Completed Stays</small>
          </div>
          <i>
            <CheckCircle2 className="h-4 w-4" />
          </i>
        </div>
        <div className="gd-han-stat is-purple">
          <div>
            <b>{fmtMoney(revenue)}</b>
            <small>Total Revenue</small>
          </div>
          <i>
            <Banknote className="h-4 w-4" />
          </i>
        </div>
      </div>

      <section className="gd-han-sec">
        <div className="gd-han-sec-head">
          <div className="gd-han-sec-icon">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div>
            <h2>Property Performance & Analytics</h2>
            <p>Live occupancy, booking pipeline, and monthly volume</p>
          </div>
        </div>
        <div className="gd-han-grid">
          <article className="gd-han-panel">
            <div className="gd-han-panel-head">
              <div>
                <h3>Occupancy Rate</h3>
                <p>Room-nights booked in the last 30 days</p>
              </div>
            </div>
            <div className="gd-han-panel-body">
              <OccupancyRing pct={occupancy} />
            </div>
          </article>
          <article className="gd-han-panel">
            <div className="gd-han-panel-head">
              <div>
                <h3>Booking Pipeline</h3>
                <p>Reservations by status</p>
              </div>
              <span className="gd-han-pill">{bookings.length} Total</span>
            </div>
            <div className="gd-han-panel-body">
              <DashboardDonutChart
                data={pipeline}
                total={bookings.length}
                emptyLabel="No reservations recorded yet"
              />
            </div>
          </article>
          <article className="gd-han-panel">
            <div className="gd-han-panel-head">
              <div>
                <h3>Monthly Booking Trend</h3>
                <p>Monthly reservation volume</p>
              </div>
              <span className="gd-han-pill">Last 6 months</span>
            </div>
            <div className="gd-han-panel-body">
              <DashboardBarChart data={monthly} />
            </div>
          </article>
        </div>
      </section>

      <section className="gd-han-sec">
        <div className="gd-han-sec-head">
          <div className="gd-han-sec-icon">
            <Banknote className="h-4 w-4" />
          </div>
          <div>
            <h2>Revenue and demand</h2>
            <p>Earnings by month and bookings by room type</p>
          </div>
        </div>
        <div className="gd-han-grid is-two">
          <article className="gd-han-panel">
            <div className="gd-han-panel-head">
              <div>
                <h3>Revenue Trend</h3>
                <p>Earnings by month</p>
              </div>
              <span className="gd-han-pill">Last 6 months</span>
            </div>
            <div className="gd-han-panel-body">
              <DashboardBarChart data={revenueBars} barColor="#5b8dee" />
            </div>
          </article>
          <article className="gd-han-panel">
            <div className="gd-han-panel-head">
              <div>
                <h3>Room demand</h3>
                <p>Bookings by room type</p>
              </div>
            </div>
            <div className="gd-han-panel-body">
              <DashboardDonutChart
                data={roomDemand}
                total={bookings.length}
                emptyLabel="No room bookings yet."
              />
            </div>
          </article>
        </div>
      </section>
    </div>
  )
}
