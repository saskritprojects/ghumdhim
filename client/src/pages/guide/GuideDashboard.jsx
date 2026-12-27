import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { bookingDisplayName } from '../../utils/bookingDisplayName'
import {
  CalendarCheck,
  Star,
  MessageSquare,
  MapPin,
  TrendingUp,
  Compass,
  Banknote,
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
import { formatDashboardSideWhen } from '../../utils/dashboardWhen'
import { DashboardDonutChart, DashboardBarChart } from '../../components/dashboard/DashCharts'
import DashboardDateBadge from '../../components/dashboard/DashboardDateBadge'
import chatbotIcon from '../../assets/chatbot.png'


function travellerProfileHref(booking) {
  const tourist = booking?.tourist
  const id =
    (tourist && typeof tourist === 'object'
      ? tourist._id || tourist.id
      : tourist) || booking?.touristId
  return id ? `/travellers/${id}` : null
}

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

export default function GuideDashboard() {
  const { token, user } = useAuth()
  const [bookings, setBookings] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [destinations, setDestinations] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      const [bookRes, anRes, destRes] = await Promise.all([
        apiFetch('/api/guide/bookings', { token }),
        apiFetch('/api/guide/analytics', { token }),
        apiFetch('/api/destinations?limit=4', { token }),
      ])
      setBookings(bookRes.ok ? listFrom(bookRes.data, ['items', 'bookings']) : [])
      setAnalytics(anRes.ok ? anRes.data?.stats || anRes.data : null)
      setDestinations(destRes.ok ? listFrom(destRes.data, ['items', 'destinations']) : [])
      setLoading(false)
    }
    load()
  }, [token])

  const stats = useMemo(() => ({
    bookings: analytics?.bookings ?? analytics?.totalBookings ?? bookings.length,
    availableDays: analytics?.availableDays ?? 0,
    completed: analytics?.completed ?? bookings.filter((b) => String(b.status).toLowerCase() === 'completed').length,
    revenue: analytics?.revenue ?? analytics?.earnings ?? 0,
    rating: analytics?.rating ?? (user?.rating || 0),
    pending: bookings.filter((b) => ['pending', 'requested'].includes(String(b.status || '').toLowerCase())).length,
  }), [analytics, bookings, user])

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
    return []
  }, [analytics])

  const trekPopularity = useMemo(() => {
    const counts = {}
    bookings.forEach((b) => {
      const name = b.destination || b.title || 'Himalayan Trek'
      counts[name] = (counts[name] || 0) + 1
    })
    const colorPool = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4']
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1])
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

  return (
    <div className="gd-prov-dash is-guide-full">
      {/* Hello Mast - Authentic Nepal design system matching TouristDashboard */}
      <section className="gd-tdash-hello">
        {/* Top: Sharp rectangular date badge */}
        <div className="gd-tdash-hello-top">
          <DashboardDateBadge />
        </div>

        {/* Middle Main Row: Badge + Title on left, Action CTA on right */}
        <div className="gd-tdash-hello-main">
          <div className="gd-tdash-welcome-title-wrap">
            <div className="flex flex-col items-start gap-1">
              <span className="gd-guide-badge">
                <ShieldCheck className="h-3 w-3 inline mr-1" />
                Verified Mountain Guide Desk
              </span>
              <h1>{user?.name || 'Mountain Guide Desk'}</h1>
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
              {Number(stats.rating) > 0 ? Number(stats.rating).toFixed(1) : '—'}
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
          <i><Banknote className="h-4 w-4" /></i>
        </div>
      </div>

      {/* Trek Guide Analytics & Utilization - Matching Hotel & Provider Dashboards */}
      <section className="gd-htl-dash-analytics-sec gd-dash-below">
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

      {/* Popular Trekking Destinations - from database */}
      {destinations.length > 0 && (
        <section className="gd-htl-dash-rooms-sec">
          <div className="gd-htl-dash-sec-head">
            <div className="gd-htl-sec-head-left">
              <div className="gd-htl-sec-head-icon">
                <MapPin className="w-4 h-4 text-emerald-700" />
              </div>
              <div>
                <h2>Popular Trekking Destinations</h2>
                <p>High-demand regions guided through GhumDhim</p>
              </div>
            </div>
            <Link to="/destinations" className="gd-htl-dash-sublink">
              <span>Browse all</span>
              <ChevronRight className="h-3.5 w-3.5 inline ml-1" />
            </Link>
          </div>
          <div className="gd-htl-dash-room-grid">
            {destinations.slice(0, 4).map((dest) => (
              <Link to={`/destinations/${dest.slug || dest._id}`} key={dest._id || dest.slug} className="gd-htl-dash-room-card">
                <div className="gd-htl-dash-room-img">
                  <img
                    src={dest.image || 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=500&q=80'}
                    alt={dest.name}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=500&q=80'
                    }}
                  />
                  {dest.category && (
                    <span className="absolute left-2.5 top-2.5 rounded-md bg-panel/95 px-2 py-0.5 text-[10.5px] font-bold text-brand shadow-sm backdrop-blur-sm">
                      {dest.category}
                    </span>
                  )}
                </div>
                <div className="gd-htl-dash-room-info">
                  <h4>{dest.name}</h4>
                  <p><MapPin className="h-3 w-3 inline mr-1 text-muted" />{dest.region || dest.location || 'Nepal'}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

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
              {recent.map((b) => {
                const profileTo = travellerProfileHref(b)
                const guestName =
                  b.tourist?.name || b.touristName || b.title || 'Traveller'
                const when = formatDashboardSideWhen(
                  b.startDate || b.date || b.checkIn,
                  b.createdAt
                )
                return (
                <li key={b.id || b._id}>
                  {profileTo ? (
                    <Link to={profileTo} className="gd-htl-dash-guest-avatar">
                      {guestName.charAt(0).toUpperCase()}
                    </Link>
                  ) : (
                    <span className="gd-htl-dash-guest-avatar">
                      {guestName.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <strong className="block truncate">
                      {profileTo ? (
                        <Link to={profileTo} className="gd-guide-dash-guest-link">
                          {guestName}
                        </Link>
                      ) : (
                        guestName
                      )}
                    </strong>
                    <small className="gd-htl-dash-guest-sub truncate">
                      {bookingDisplayName(b)} · {b.destination || 'Nepal'}
                    </small>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <time className="gd-htl-dash-when">
                      <span>{when.date}</span>
                      {when.time ? <span>{when.time}</span> : null}
                    </time>
                    <span className="gd-htl-dash-status-pill" data-status={b.status}>
                      {String(b.status || 'pending').replace(/_/g, ' ')}
                    </span>
                  </div>
                </li>
                )
              })}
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




