import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarCheck,
  Star,
  MessageSquare,
  MapPin,
  TrendingUp,
  Compass,
  DollarSign,
  ChevronRight,
  ShieldCheck,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Sparkles,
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

const STATUS_COLORS = {
  pending: '#f59e0b',
  confirmed: '#10b981',
  completed: '#3b82f6',
  cancelled: '#ef4444',
  rejected: '#f97316',
  in_progress: '#06b6d4',
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const TREK_ROUTES = [
  {
    name: 'Annapurna Circuit',
    days: '12-16 Days',
    region: 'Gandaki',
    image: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=500&q=80',
  },
  {
    name: 'Everest Base Camp',
    days: '14 Days',
    region: 'Khumbu',
    image: 'https://images.unsplash.com/photo-1585409677983-0f6c41ca9c3b?auto=format&fit=crop&w=500&q=80',
  },
  {
    name: 'Langtang Valley',
    days: '7-9 Days',
    region: 'Bagmati',
    image: '/images/langtang-valley.jpg',
  },
  {
    name: 'Mardi Himal Trek',
    days: '5-6 Days',
    region: 'Annapurna',
    image: 'https://images.unsplash.com/photo-1575550959106-5a7defe28b56?auto=format&fit=crop&w=500&q=80',
  },
]

export default function GuideDashboard() {
  const { token, user } = useAuth()
  const [bookings, setBookings] = useState([])
  const [availability, setAvailability] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const [bookRes, availRes, anRes] = await Promise.all([
        apiFetch('/api/guide/bookings', { token }),
        apiFetch('/api/guide/availability', { token }),
        apiFetch('/api/guide/analytics', { token }),
      ])
      setBookings(bookRes.ok ? listFrom(bookRes.data, ['items', 'bookings']) : [])
      setAvailability(availRes.ok ? listFrom(availRes.data, ['items', 'dates', 'availability']) : [])
      setAnalytics(anRes.ok ? anRes.data?.stats || anRes.data : null)
      setLoading(false)
    }
    load()
  }, [token])

  const stats = useMemo(() => ({
    bookings: analytics?.bookings ?? bookings.length,
    availableDays: analytics?.availableDays ?? availability.length,
    completed: analytics?.completed ?? bookings.filter((b) => String(b.status).toLowerCase() === 'completed').length,
    revenue: analytics?.revenue ?? 0,
    rating: analytics?.rating ?? (user?.rating || 4.8),
    pending: bookings.filter((b) => ['pending', 'requested'].includes(String(b.status || '').toLowerCase())).length,
  }), [analytics, bookings, availability, user])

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
    return Object.entries(counts).map(([rawKey, value]) => {
      const formattedLabel = rawKey.charAt(0).toUpperCase() + rawKey.slice(1).replace(/_/g, ' ')
      return {
        label: formattedLabel,
        value,
        color: STATUS_COLORS[rawKey] || '#8b5cf6',
      }
    })
  }, [bookings])

  const monthlyChartData = useMemo(() => {
    const raw = analytics?.monthly || []
    if (raw.length) {
      return raw.map((row) => ({
        label: row._id ? `${MONTHS[(row._id.m || 1) - 1]}` : row.month || '?',
        value: Number(row.count) || 0,
        revenue: Number(row.revenue) || 0,
      }))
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

  const trekPopularity = useMemo(() => {
    const counts = {}
    bookings.forEach((b) => {
      const name = b.destination || b.title || 'Himalayan Trek'
      counts[name] = (counts[name] || 0) + 1
    })
    const colorPool = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4']
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1])
    if (entries.length === 0) {
      return [
        { label: 'Annapurna Circuit', value: 0, color: '#10b981' },
        { label: 'Everest Base Camp', value: 0, color: '#3b82f6' },
        { label: 'Langtang Valley', value: 0, color: '#f59e0b' },
      ]
    }
    if (entries.length > 4) {
      const top4 = entries.slice(0, 4)
      const others = entries.slice(4).reduce((sum, [, count]) => sum + count, 0)
      const result = top4.map(([label, value], i) => ({
        label,
        value,
        color: colorPool[i % colorPool.length],
      }))
      if (others > 0) {
        result.push({
          label: 'Other treks',
          value: others,
          color: '#94a3b8',
        })
      }
      return result
    }
    return entries.map(([label, value], i) => ({
      label,
      value,
      color: colorPool[i % colorPool.length],
    }))
  }, [bookings])


  const recent = bookings.slice(0, 5)

  const dateParts = useMemo(() => {
    const d = new Date()
    const dayName = d.toLocaleDateString(undefined, { weekday: 'long' })
    const dayNum = d.toLocaleDateString(undefined, { day: 'numeric' })
    const monthName = d.toLocaleDateString(undefined, { month: 'long' })
    return { dayName, dayNum, monthName }
  }, [])

  return (
    <div className="gd-prov-dash is-guide-full">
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
              <span className="gd-guide-badge">
                <ShieldCheck className="h-3 w-3 inline mr-1" />
                Verified Mountain Guide Desk
              </span>
              <h1>{user?.businessName || user?.name || 'Mountain Guide Desk'}</h1>
            </div>
          </div>

          <div className="gd-tdash-bot-track">
            <Link
              to="/guide/ai"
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
            {stats.pending > 0 ? (
              <Link to="/guide/bookings" className="gd-tdash-plan-btn is-alert">
                <span>{stats.pending} pending requests</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <Link to="/guide/availability" className="gd-tdash-plan-btn">
                <span>Update Calendar</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>

        {/* Bottom: Subtitle */}
        <div className="gd-tdash-hello-bottom">
          <span className="gd-tdash-hello-sub">
            Trekking itineraries, traveller inquiries, and expedition calendar overview.
          </span>
        </div>
      </section>

      {/* KPI Stats Strip - matching TouristDashboard 5-item format */}
      <div className="gd-tdash-stats">
        <Link to="/guide/bookings" className="gd-tdash-stat">
          <div>
            <b>{loading ? '—' : stats.bookings}</b>
            <small>Total Bookings</small>
          </div>
          <i><BookOpen className="h-4 w-4" /></i>
        </Link>
        <Link to="/guide/availability" className="gd-tdash-stat is-blue">
          <div>
            <b>{loading ? '—' : stats.availableDays}</b>
            <small>Available Days</small>
          </div>
          <i><Calendar className="h-4 w-4" /></i>
        </Link>
        <div className="gd-tdash-stat is-yellow">
          <div>
            <b className="inline-flex items-center gap-1">
              <Star className="h-4 w-4 fill-amber-500 text-amber-500 inline" />
              {Number(stats.rating).toFixed(1)}
            </b>
            <small>Guide Rating</small>
          </div>
          <i><Star className="h-4 w-4" /></i>
        </div>
        <div className="gd-tdash-stat is-green">
          <div>
            <b>{loading ? '—' : stats.completed}</b>
            <small>Completed Treks</small>
          </div>
          <i><CheckCircle2 className="h-4 w-4" /></i>
        </div>
        <div className="gd-tdash-stat is-purple">
          <div>
            <b style={{ fontSize: '1.18rem' }}>{loading ? '—' : fmtMoney(stats.revenue)}</b>
            <small>Total Earnings</small>
          </div>
          <i><DollarSign className="h-4 w-4" /></i>
        </div>
      </div>

      {/* Trek Guide Analytics & Utilization - Matching Hotel & Provider Dashboards */}
      <section className="gd-htl-dash-analytics-sec">
        <div className="gd-htl-dash-sec-head">
          <div className="gd-htl-sec-head-left">
            <div className="gd-htl-sec-head-icon">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
            </div>
            <div>
              <h2>Trek Guide Analytics & Utilization</h2>
              <p>Guiding performance, request pipeline, and service score</p>
            </div>
          </div>
          <Link to="/guide/analytics" className="gd-htl-dash-sublink">
            <span>Detailed scoreboard</span>
            <ChevronRight className="h-3.5 w-3.5 inline ml-1" />
          </Link>
        </div>

        <div className="gd-htl-dash-analytics">
          {/* Card 1: Booking Pipeline */}
          <div className="gd-htl-dash-chart-panel">
            <div className="gd-htl-card-head">
              <div>
                <h3>Booking Pipeline</h3>
                <p>Inquiries & expedition status</p>
              </div>
              <span className="gd-htl-count-pill">{bookings.length} Total</span>
            </div>
            <div className="gd-htl-chart-body">
              <DashboardDonutChart
                data={bookingsByStatus}
                total={bookings.length}
                emptyLabel="No inquiries recorded yet"
              />
            </div>
          </div>

          {/* Card 2: Monthly Inquiries Trend */}
          <div className="gd-htl-dash-chart-panel">
            <div className="gd-htl-card-head">
              <div>
                <h3>Monthly Inquiries Trend</h3>
                <p>Expedition volume over time</p>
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

          {/* Card 3: Expedition Popularity */}
          <div className="gd-htl-dash-chart-panel">
            <div className="gd-htl-card-head">
              <div>
                <h3>Expedition Popularity</h3>
                <p>Bookings by trekking region</p>
              </div>
              <span className="gd-htl-count-pill is-trend">
                <Sparkles className="h-3 w-3 inline mr-1 text-emerald-600" />
                Top guided
              </span>
            </div>
            <div className="gd-htl-chart-body">
              <DashboardDonutChart
                data={trekPopularity}
                total={bookings.length}
                emptyLabel="No expeditions guided yet"
              />
            </div>
          </div>
        </div>

      </section>

      {/* Featured Trekking Routes - Enhanced visual cards with 175px images */}
      <section className="gd-htl-dash-rooms-sec">
        <div className="gd-htl-dash-sec-head">
          <div className="gd-htl-sec-head-left">
            <div className="gd-htl-sec-head-icon">
              <MapPin className="w-4 h-4 text-emerald-700" />
            </div>
            <div>
              <h2>Featured Himalayan Trekking Regions</h2>
              <p>High-demand routes guided through GhumDhim</p>
            </div>
          </div>
        </div>
        <div className="gd-htl-dash-room-grid">
          {TREK_ROUTES.map((route) => (
            <div key={route.name} className="gd-htl-dash-room-card">
              <div className="gd-htl-dash-room-img">
                <img
                  src={route.image}
                  alt={route.name}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=500&q=80'
                  }}
                />
                <span className="absolute left-2.5 top-2.5 rounded-md bg-white/95 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 shadow-sm backdrop-blur-sm">
                  {route.days}
                </span>
              </div>
              <div className="gd-htl-dash-room-info">
                <h4>{route.name}</h4>
                <p><MapPin className="h-3 w-3 inline mr-1 text-slate-400" />{route.region} Province</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Main Grid: Recent Bookings & Actions - flush fit */}
      <div className="gd-htl-dash-body">
        <section className="gd-htl-dash-panel">
          <div className="gd-htl-dash-panel-header">
            <h2>Recent traveller requests</h2>
            <Link to="/guide/bookings" className="gd-htl-dash-sublink">View all</Link>
          </div>
          {loading ? (
            <p className="gd-ops-empty">Loading requests...</p>
          ) : recent.length === 0 ? (
            <p className="gd-ops-empty">No traveller booking requests yet. Once tourists select your guide profile, they will appear here.</p>
          ) : (
            <ul className="gd-htl-dash-list">
              {recent.map((b) => (
                <li key={b.id || b._id}>
                  <span className="gd-htl-dash-guest-avatar">
                    {(b.tourist?.name || b.touristName || 'T').charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong className="block truncate">
                      {b.tourist?.name || b.touristName || b.title || 'Traveller'}
                    </strong>
                    <small className="gd-htl-dash-guest-sub truncate">
                      {b.title || 'Trekking expedition'} · {b.destination || 'Nepal'}
                    </small>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <time className="block text-xs opacity-70">
                      {String(b.startDate || b.date || b.checkIn || '').slice(0, 10) || '—'}
                    </time>
                    <span className="gd-htl-dash-status-pill" data-status={b.status}>
                      {String(b.status || 'pending').replace(/_/g, ' ')}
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
              Quick guide actions
            </h2>
          </div>
          <div className="gd-htl-dash-actions">
            <Link to="/guide/availability">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-green">
                  <CalendarCheck size={15} />
                </span>
                Set available dates
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link to="/guide/bookings">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-blue">
                  <Compass size={15} />
                </span>
                Review booking requests
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link to="/guide/chat">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-purple">
                  <MessageSquare size={15} />
                </span>
                Traveller messages
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link to="/guide/policy">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-amber">
                  <MapPin size={15} />
                </span>
                Guiding rates & policies
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link to="/guide/analytics">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-teal">
                  <TrendingUp size={15} />
                </span>
                Detailed analytics
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}




