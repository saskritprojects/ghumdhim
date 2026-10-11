import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronRight,
  BedDouble,
  TrendingUp,
  DollarSign,
  Building2,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  FileText,
  MessageSquare,
  BarChart3,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import { DashboardDonutChart, DashboardBarChart } from '../../components/dashboard/DashCharts'
import chatbotIcon from '../../assets/chatbot.png'


function listFrom(data, keys = ['items']) {
  if (!data) return []
  if (Array.isArray(data)) return data
  for (const k of keys) {
    if (Array.isArray(data[k])) return data[k]
  }
  return []
}

function fmtMoney(n) {
  const v = Number(n) || 0
  if (v >= 1000000) return `NPR ${(v / 1000000).toFixed(1)}M`
  if (v >= 1000) return `NPR ${(v / 1000).toFixed(1)}k`
  return `NPR ${v.toLocaleString()}`
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

const ROOM_FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=500&q=80',
  'https://images.unsplash.com/photo-1566665797739-1674de7a421a?auto=format&fit=crop&w=500&q=80',
  'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=500&q=80',
  'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=500&q=80',
]

export default function HotelDashboard() {
  const { token, user } = useAuth()
  const [bookings, setBookings] = useState([])
  const [rooms, setRooms] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const [bookRes, roomRes, anRes] = await Promise.all([
        apiFetch('/api/hotel/bookings', { token }),
        apiFetch('/api/hotel/rooms', { token }),
        apiFetch('/api/hotel/analytics', { token }),
      ])
      setBookings(bookRes.ok ? listFrom(bookRes.data, ['items', 'bookings']) : [])
      setRooms(roomRes.ok ? listFrom(roomRes.data, ['items', 'rooms']) : [])
      setAnalytics(anRes.ok ? anRes.data?.stats || anRes.data : null)
      setLoading(false)
    }
    load()
  }, [token])

  const occupancyPct = useMemo(() => {
    if (analytics?.occupancy != null) return Math.min(100, Number(analytics.occupancy))
    const confirmed = Number(analytics?.confirmed) || bookings.filter(b => ['confirmed', 'checked_in', 'completed'].includes(String(b.status || '').toLowerCase())).length || 0
    const total = Number(analytics?.totalBookings) || bookings.length || 0
    if (!total) return 0
    return Math.min(100, Math.round((confirmed / total) * 100))
  }, [analytics, bookings])

  const occupancyLabel = `${occupancyPct}%`

  const pending = bookings.filter((b) =>
    ['pending', 'requested'].includes(String(b.status || '').toLowerCase())
  ).length

  const completed = analytics?.completed ?? bookings.filter((b) =>
    String(b.status || '').toLowerCase() === 'completed'
  ).length

  const revenue = analytics?.revenue ?? 0

  const recent = bookings.slice(0, 4)

  const bookingsByStatus = useMemo(() => {
    if (bookings.length === 0) {
      return [
        { label: 'Confirmed', value: 0, color: '#10b981' },
        { label: 'Pending', value: 0, color: '#f59e0b' },
        { label: 'Completed', value: 0, color: '#3b82f6' },
      ]
    }
    const counts = {}
    bookings.forEach((b) => {
      const s = String(b.status || 'pending').toLowerCase()
      counts[s] = (counts[s] || 0) + 1
    })
    const colorMap = {
      pending: '#f59e0b',
      confirmed: '#10b981',
      completed: '#3b82f6',
      cancelled: '#ef4444',
      checked_in: '#06b6d4',
      checked_out: '#8b5cf6',
      rejected: '#f97316',
    }
    return Object.entries(counts).map(([rawKey, value]) => {
      const formattedLabel = rawKey.charAt(0).toUpperCase() + rawKey.slice(1).replace(/_/g, ' ')
      return {
        label: formattedLabel,
        value,
        color: colorMap[rawKey] || '#64748b',
      }
    })
  }, [bookings])


  const monthlyChartData = useMemo(() => {
    const raw = analytics?.monthly || []
    if (raw.length) {
      return raw.map((row) => {
        const label = row._id ? `${MONTHS[(row._id.m || 1) - 1]}` : row.month || '?'
        return { label, value: Number(row.count) || 0, revenue: Number(row.revenue) || 0 }
      })
    }
    return [
      { label: 'Oct', value: bookings.length ? 1 : 0 },
      { label: 'Nov', value: 0 },
      { label: 'Dec', value: 0 },
      { label: 'Jan', value: 0 },
      { label: 'Feb', value: 0 },
      { label: 'Mar', value: 0 },
    ]
  }, [analytics, bookings.length])

  const dateParts = useMemo(() => {
    const d = new Date()
    const dayName = d.toLocaleDateString(undefined, { weekday: 'long' })
    const dayNum = d.toLocaleDateString(undefined, { day: 'numeric' })
    const monthName = d.toLocaleDateString(undefined, { month: 'long' })
    return { dayName, dayNum, monthName }
  }, [])

  return (
    <div className="gd-htl-dash">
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
              <span className="gd-htl-dash-badge">
                <Building2 className="h-3 w-3 inline mr-1" />
                Hotel Operations Desk
              </span>
              <h1>{user?.businessName || user?.name || 'Hotel Property Desk'}</h1>
            </div>
          </div>

          <div className="gd-tdash-bot-track">
            <Link
              to="/hotel/ai"
              className="gd-tdash-bot-patrol"
              title="Need help? Ask GhumDhim AI"
              aria-label="GhumDhim AI Assistant - Need help?"
            >
              <div className="gd-tdash-bot-bubble">
                <span className="gd-tdash-bot-bubble-text">Need help?</span>
                <span className="gd-tdash-bot-bubble-tail" aria-hidden="true" />
              </div>
              <div className="gd-tdash-bot-avatar-box">
                <img
                  src={chatbotIcon}
                  alt="AI Assistant"
                  className="gd-tdash-bot-avatar-img"
                />
                <span className="gd-tdash-bot-pulse-dot" aria-hidden="true" />
              </div>
            </Link>
          </div>

          <div className="gd-tdash-hello-cta">
            {pending > 0 ? (
              <Link to="/hotel/bookings" className="gd-tdash-plan-btn is-alert">
                <span>{pending} pending review</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <Link to="/hotel/rooms" className="gd-tdash-plan-btn">
                <span>Manage Rooms</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>

        {/* Bottom: Subtitle */}
        <div className="gd-tdash-hello-bottom">
          <span className="gd-tdash-hello-sub">
            Manage room inventory, guest reservations, and property revenue performance.
          </span>
        </div>
      </section>

      {/* KPI Stats Strip - matching TouristDashboard 5-item format */}
      <div className="gd-tdash-stats">
        <Link to="/hotel/bookings" className="gd-tdash-stat">
          <div>
            <b>{loading ? '—' : bookings.length}</b>
            <small>Total Bookings</small>
          </div>
          <i><BookOpen className="h-4 w-4" /></i>
        </Link>
        <Link to="/hotel/rooms" className="gd-tdash-stat is-blue">
          <div>
            <b>{loading ? '—' : rooms.length}</b>
            <small>Rooms Listed</small>
          </div>
          <i><BedDouble className="h-4 w-4" /></i>
        </Link>
        <Link to="/hotel/analytics" className="gd-tdash-stat is-yellow">
          <div>
            <b>{loading ? '—' : occupancyLabel}</b>
            <small>Occupancy Rate</small>
          </div>
          <i><TrendingUp className="h-4 w-4" /></i>
        </Link>
        <div className="gd-tdash-stat is-green">
          <div>
            <b>{loading ? '—' : completed}</b>
            <small>Completed Stays</small>
          </div>
          <i><CheckCircle2 className="h-4 w-4" /></i>
        </div>
        <div className="gd-tdash-stat is-purple">
          <div>
            <b style={{ fontSize: '1.18rem' }}>{loading ? '—' : fmtMoney(revenue)}</b>
            <small>Total Revenue</small>
          </div>
          <i><DollarSign className="h-4 w-4" /></i>
        </div>
      </div>

      {/* Property Performance & Analytics - Matching TouristDashboard TravelAnalytics format */}
      <section className="gd-htl-dash-analytics-sec">
        <div className="gd-htl-dash-sec-head">
          <div className="gd-htl-sec-head-left">
            <div className="gd-htl-sec-head-icon">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
            </div>
            <div>
              <h2>Property Performance & Analytics</h2>
              <p>Live occupancy gauge, booking pipeline, and volume tracking</p>
            </div>
          </div>
          <Link to="/hotel/analytics" className="gd-htl-dash-sublink">
            <span>Full analytics view</span>
            <ChevronRight className="h-3.5 w-3.5 inline ml-1" />
          </Link>
        </div>

        <div className="gd-htl-dash-analytics">
          {/* Panel 1: Occupancy Rate */}
          <div className="gd-htl-dash-chart-panel">
            <div className="gd-htl-card-head">
              <div>
                <h3>Occupancy Rate</h3>
                <p>Confirmed bookings ratio</p>
              </div>
            </div>
            <div className="gd-htl-chart-body flex flex-col justify-center gap-2">
              <div className="gd-htl-ring-wrap">
                <HotelRing pct={occupancyPct} />
              </div>
              <div className="gd-htl-ring-footer">
                <span className="gd-htl-stat-pill">
                  <BedDouble className="h-3.5 w-3.5 inline text-emerald-600 mr-1" />
                  {rooms.length} active room type{rooms.length === 1 ? '' : 's'}
                </span>
              </div>
            </div>
          </div>

          {/* Panel 2: Booking Pipeline */}
          <div className="gd-htl-dash-chart-panel">
            <div className="gd-htl-card-head">
              <div>
                <h3>Booking Pipeline</h3>
                <p>Reservations by status</p>
              </div>
              <span className="gd-htl-count-pill">{bookings.length} Total</span>
            </div>
            <div className="gd-htl-chart-body">
              <DashboardDonutChart
                data={bookingsByStatus}
                total={bookings.length}
                emptyLabel="No reservations recorded yet"
              />
            </div>
          </div>

          {/* Panel 3: Monthly Booking Trend */}
          <div className="gd-htl-dash-chart-panel">
            <div className="gd-htl-card-head">
              <div>
                <h3>Monthly Booking Trend</h3>
                <p>Monthly reservation volume</p>
              </div>
              <span className="gd-htl-count-pill is-trend">
                <TrendingUp className="h-3 w-3 inline mr-1 text-emerald-600" />
                Last 6 months
              </span>
            </div>
            <div className="gd-htl-chart-body">
              <DashboardBarChart data={monthlyChartData} />
            </div>
          </div>
        </div>

      </section>

      {/* Room Showcase - enhanced visual cards with larger images */}
      <section className="gd-htl-dash-rooms-sec">
        <div className="gd-htl-dash-sec-head">
          <div className="gd-htl-sec-head-left">
            <div className="gd-htl-sec-head-icon">
              <BedDouble className="w-4 h-4 text-blue-700" />
            </div>
            <div>
              <h2>Your Listed Rooms</h2>
              <p>Visual overview of accommodations and capacity</p>
            </div>
          </div>
          <Link to="/hotel/rooms" className="gd-htl-dash-sublink">
            <span>Manage all ({rooms.length})</span>
            <ChevronRight className="h-3.5 w-3.5 inline ml-1" />
          </Link>
        </div>

        {rooms.length === 0 ? (
          <div className="gd-htl-dash-empty-rooms">
            <BedDouble className="h-6 w-6 text-emerald-600 mx-auto mb-1.5" />
            <p>You haven&apos;t listed any rooms yet. Add your rooms to start receiving guest bookings.</p>
            <Link to="/hotel/rooms" className="gd-ops-btn mt-2 inline-block">
              + Add First Room
            </Link>
          </div>
        ) : (
          <div className="gd-htl-dash-room-grid">
            {rooms.slice(0, 4).map((r, idx) => {
              const img = r.images?.[0] || r.image || ROOM_FALLBACK_IMAGES[idx % ROOM_FALLBACK_IMAGES.length]
              const roomPrice = Number(r.pricePerNight ?? r.price ?? r.rate ?? 0)
              return (
                <Link to="/hotel/rooms" key={r.id || r._id || idx} className="gd-htl-dash-room-card">
                  <div className="gd-htl-dash-room-img">
                    <img src={img} alt={r.name || r.title || 'Room'} loading="lazy" />
                    <span className="gd-htl-dash-room-price">
                      NPR {roomPrice.toLocaleString()}
                      <small>/night</small>
                    </span>
                  </div>
                  <div className="gd-htl-dash-room-info">
                    <h4>{r.name || r.title || `Room #${idx + 1}`}</h4>
                    <p>{r.type || 'Standard Room'} · {r.capacity || r.maxGuests || 2} Guests max</p>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {/* Main Grid: Recent Bookings & Actions - flush fit */}
      <div className="gd-htl-dash-body">
        <section className="gd-htl-dash-panel">
          <div className="gd-htl-dash-panel-header">
            <h2>Recent reservations</h2>
            <Link to="/hotel/bookings" className="gd-htl-dash-sublink">View all</Link>
          </div>
          {loading ? (
            <p className="gd-ops-empty">Loading bookings...</p>
          ) : recent.length === 0 ? (
            <p className="gd-ops-empty">No reservations received yet. They will appear here in real time.</p>
          ) : (
            <ul className="gd-htl-dash-list">
              {recent.map((b) => (
                <li key={b.id || b._id}>
                  <span className="gd-htl-dash-guest-avatar">
                    {(b.guestName || b.tourist?.name || 'G').charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong className="block truncate">
                      {b.guestName || b.tourist?.name || b.touristName || b.title || 'Guest'}
                    </strong>
                    <small className="gd-htl-dash-guest-sub">
                      {b.roomName || b.type || 'Room booking'} · {String(b.status || 'pending').replace(/_/g, ' ')}
                    </small>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <time className="block text-xs opacity-70">
                      {String(b.checkIn || b.startDate || b.date || '').slice(0, 10) || '—'}
                    </time>
                    <span className="gd-htl-dash-status-pill" data-status={b.status}>
                      {b.status || 'pending'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="gd-htl-dash-panel">
          <div className="gd-htl-dash-panel-header">
            <h2 className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              Quick management
            </h2>
          </div>
          <div className="gd-htl-dash-actions">
            <Link to="/hotel/bookings">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-green">
                  <CalendarCheck size={15} />
                </span>
                Review bookings
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link to="/hotel/rooms">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-blue">
                  <BedDouble size={15} />
                </span>
                Edit room inventory
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link to="/hotel/policy">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-amber">
                  <FileText size={15} />
                </span>
                Cancellation policy
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link to="/hotel/chat">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-purple">
                  <MessageSquare size={15} />
                </span>
                Guest messages
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link to="/hotel/analytics">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-teal">
                  <BarChart3 size={15} />
                </span>
                Detailed analytics scoreboard
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}

function HotelRing({ pct = 0 }) {
  const size = 130
  const strokeWidth = 10
  const r = (size - strokeWidth) / 2
  const circ = 2 * Math.PI * r
  const dash = ((Math.min(pct, 100) / 100) * circ).toFixed(2)
  const cx = size / 2, cy = size / 2
  const color = pct >= 70 ? '#10b981' : pct >= 40 ? '#f59e0b' : '#3b82f6'
  return (
    <div className="gd-htl-ring-wrap">
      <svg width={size} height={size} role="img" aria-label="Occupancy ring" className="gd-htl-ring-svg">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" strokeOpacity={0.08} strokeWidth={strokeWidth} />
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
          style={{ transition: 'stroke-dasharray 0.8s cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
        <text x={cx} y={cy - 2} textAnchor="middle" className="gd-htl-ring-val" style={{ fill: color }}>
          {pct}%
        </text>
        <text x={cx} y={cy + 15} textAnchor="middle" className="gd-htl-ring-sub">
          occupancy
        </text>
      </svg>
    </div>
  )
}



