import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ChevronRight,
  Compass,
  MessageSquare,
  Package,
  FileText,
  ClipboardList,
  TrendingUp,
  DollarSign,
  Sparkles,
  MapPin,
  ArrowRight,
  BookOpen,
  CheckCircle2,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import { StatusBadge } from '../../components/dashboard/DashPrimitives'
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

function money(n) {
  return `NPR ${Number(n || 0).toLocaleString()}`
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

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

const ACTIVITY_FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1533130061792-64b345e4a833?auto=format&fit=crop&w=500&q=80',
  'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=500&q=80',
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=500&q=80',
  'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=500&q=80',
]

export default function ProviderDashboard() {
  const { token, user } = useAuth()
  const [bookings, setBookings] = useState([])
  const [activities, setActivities] = useState([])
  const [packages, setPackages] = useState([])
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const [bookRes, actRes, pkgRes, anRes] = await Promise.all([
        apiFetch('/api/provider/bookings', { token }),
        apiFetch('/api/provider/activities', { token }),
        apiFetch('/api/provider/packages', { token }),
        apiFetch('/api/provider/analytics', { token }),
      ])
      setBookings(bookRes.ok ? listFrom(bookRes.data, ['items', 'bookings']) : [])
      setActivities(actRes.ok ? listFrom(actRes.data, ['items', 'activities']) : [])
      setPackages(pkgRes.ok ? listFrom(pkgRes.data, ['items']) : [])
      setAnalytics(anRes.ok ? anRes.data?.stats || anRes.data : null)
      setLoading(false)
    }
    load()
  }, [token])

  const pending = useMemo(
    () => bookings.filter((b) => ['pending', 'requested'].includes(String(b.status || '').toLowerCase())).length,
    [bookings]
  )

  const recent = bookings.slice(0, 6)
  const verification = user?.verificationStatus
  const activityCount = analytics?.activities ?? activities.length
  const bookingCount = analytics?.bookings ?? bookings.length
  const completed = analytics?.completed ?? bookings.filter(b => String(b.status).toLowerCase() === 'completed').length
  const revenue = analytics?.revenue ?? 0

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

  const activityPopularity = useMemo(() => {
    const counts = {}
    bookings.forEach((b) => {
      const name = b.activity?.name || b.package?.name || b.title || 'Other'
      counts[name] = (counts[name] || 0) + 1
    })
    const colorPool = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4', '#ec4899']
    const entries = Object.entries(counts).sort((a, b) => b[1] - a[1])
    if (entries.length === 0 && activities.length > 0) {
      return activities.slice(0, 3).map((act, i) => ({
        label: act.name || 'Activity',
        value: 0,
        color: colorPool[i % colorPool.length],
      }))
    }
    if (entries.length > 4) {
      const top4 = entries.slice(0, 4)
      const othersCount = entries.slice(4).reduce((sum, [, count]) => sum + count, 0)
      const result = top4.map(([label, value], i) => ({
        label,
        value,
        color: colorPool[i % colorPool.length],
      }))
      if (othersCount > 0) {
        result.push({
          label: 'Other activities',
          value: othersCount,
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
  }, [bookings, activities])


  const dateParts = useMemo(() => {
    const d = new Date()
    const dayName = d.toLocaleDateString(undefined, { weekday: 'long' })
    const dayNum = d.toLocaleDateString(undefined, { day: 'numeric' })
    const monthName = d.toLocaleDateString(undefined, { month: 'long' })
    return { dayName, dayNum, monthName }
  }, [])

  return (
    <div className="gd-prov-dash is-activity">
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
              <span className="gd-prov-badge">
                <Compass className="h-3 w-3 inline mr-1" />
                Adventure & Experience Provider Desk
              </span>
              <h1>{user?.businessName || user?.name || 'Experience Provider Desk'}</h1>
            </div>
          </div>

          <div className="gd-tdash-bot-track">
            <Link
              to="/provider/ai"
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
              <Link to="/provider/bookings" className="gd-tdash-plan-btn is-alert">
                <span>{pending} pending review</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <Link to="/provider/activities" className="gd-tdash-plan-btn">
                <span>+ New Activity</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>

        {/* Bottom: Subtitle */}
        <div className="gd-tdash-hello-bottom">
          <span className="gd-tdash-hello-sub">
            Adventure tours, holiday packages, and traveller bookings in one unified desk.
          </span>
        </div>
      </section>

      {verification && verification !== 'verified' ? (
        <div className="gd-prov-dash-banner">
          <strong>
            {verification === 'pending'
              ? 'Awaiting admin verification'
              : verification === 'rejected'
                ? 'Verification rejected'
                : `Account status: ${verification}`}
          </strong>
          <span>
            {verification === 'pending'
              ? 'Your listings stay in review until an admin approves your account.'
              : 'Update your profile details, then contact support if you need help.'}
          </span>
          <Link to="/profile">Open profile</Link>
        </div>
      ) : null}

      {/* KPI Stats Strip - matching TouristDashboard 5-item format */}
      <div className="gd-tdash-stats">
        <Link to="/provider/activities" className="gd-tdash-stat">
          <div>
            <b>{loading ? '—' : activityCount}</b>
            <small>Activities</small>
          </div>
          <i><Compass className="h-4 w-4" /></i>
        </Link>
        <Link to="/provider/packages" className="gd-tdash-stat is-blue">
          <div>
            <b>{loading ? '—' : packages.length}</b>
            <small>Packages</small>
          </div>
          <i><Package className="h-4 w-4" /></i>
        </Link>
        <Link to="/provider/bookings" className="gd-tdash-stat is-yellow">
          <div>
            <b>{loading ? '—' : bookingCount}</b>
            <small>Total Bookings</small>
          </div>
          <i><BookOpen className="h-4 w-4" /></i>
        </Link>
        <div className="gd-tdash-stat is-green">
          <div>
            <b>{loading ? '—' : completed}</b>
            <small>Completed</small>
          </div>
          <i><CheckCircle2 className="h-4 w-4" /></i>
        </div>
        <div className="gd-tdash-stat is-purple">
          <div>
            <b style={{ fontSize: '1.18rem' }}>{loading ? '—' : money(revenue)}</b>
            <small>Total Revenue</small>
          </div>
          <i><DollarSign className="h-4 w-4" /></i>
        </div>
      </div>

      {/* Operations Analytics & Booking Metrics - Matching Hotel & Tourist Dashboards */}
      <section className="gd-htl-dash-analytics-sec">
        <div className="gd-htl-dash-sec-head">
          <div className="gd-htl-sec-head-left">
            <div className="gd-htl-sec-head-icon">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
            </div>
            <div>
              <h2>Operations Analytics & Booking Metrics</h2>
              <p>Experience bookings, monthly volume trends, and popularity distribution</p>
            </div>
          </div>
          <Link to="/provider/bookings" className="gd-htl-dash-sublink">
            <span>All bookings ({bookings.length})</span>
            <ChevronRight className="h-3.5 w-3.5 inline ml-1" />
          </Link>
        </div>

        <div className="gd-htl-dash-analytics">
          {/* Card 1: Booking Pipeline */}
          <div className="gd-htl-dash-chart-panel">
            <div className="gd-htl-card-head">
              <div>
                <h3>Booking Pipeline</h3>
                <p>Status distribution</p>
              </div>
              <span className="gd-htl-count-pill">{bookings.length} Total</span>
            </div>
            <div className="gd-htl-chart-body">
              <DashboardDonutChart
                data={bookingsByStatus}
                total={bookings.length}
                emptyLabel="No bookings recorded yet"
              />
            </div>
          </div>

          {/* Card 2: Monthly Booking Trend */}
          <div className="gd-htl-dash-chart-panel">
            <div className="gd-htl-card-head">
              <div>
                <h3>Monthly Booking Trend</h3>
                <p>Experience volume over time</p>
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

          {/* Card 3: Experience Popularity */}
          <div className="gd-htl-dash-chart-panel">
            <div className="gd-htl-card-head">
              <div>
                <h3>Experience Popularity</h3>
                <p>Bookings by experience</p>
              </div>
              <span className="gd-htl-count-pill is-trend">
                <Sparkles className="h-3 w-3 inline mr-1 text-emerald-600" />
                Top booked
              </span>
            </div>
            <div className="gd-htl-chart-body">
              <DashboardDonutChart
                data={activityPopularity}
                total={bookings.length}
                emptyLabel="No experience bookings yet"
              />
            </div>
          </div>
        </div>

      </section>

      {/* Listed Activities Showcase - Enhanced visual cards with 175px images */}
      <section className="gd-htl-dash-rooms-sec">
        <div className="gd-htl-dash-sec-head">
          <div className="gd-htl-sec-head-left">
            <div className="gd-htl-sec-head-icon">
              <Compass className="w-4 h-4 text-emerald-700" />
            </div>
            <div>
              <h2>Your Listed Experiences & Activities</h2>
              <p>Active adventure tours available for travellers</p>
            </div>
          </div>
          <Link to="/provider/activities" className="gd-htl-dash-sublink">
            <span>Manage all ({activities.length})</span>
            <ChevronRight className="h-3.5 w-3.5 inline ml-1" />
          </Link>
        </div>

        {activities.length === 0 ? (
          <div className="gd-htl-dash-empty-rooms">
            <Compass className="h-6 w-6 text-emerald-600 mx-auto mb-1.5" />
            <p>No experiences listed yet. Add paragliding, rafting, or day tours to start receiving bookings.</p>
            <Link to="/provider/activities" className="gd-ops-btn mt-2 inline-block">
              + Add First Experience
            </Link>
          </div>
        ) : (
          <div className="gd-htl-dash-room-grid">
            {activities.slice(0, 4).map((act, idx) => {
              const fallback = ACTIVITY_FALLBACK_IMAGES[idx % ACTIVITY_FALLBACK_IMAGES.length]
              const img = act.image || act.images?.[0] || fallback
              const actPrice = Number(act.price ?? act.pricePerPerson ?? act.rate ?? 0)
              return (
                <Link to="/provider/activities" key={act.id || act._id || idx} className="gd-htl-dash-room-card">
                  <div className="gd-htl-dash-room-img">
                    <img
                      src={img}
                      alt={act.name || 'Experience'}
                      loading="lazy"
                      onError={(e) => {
                        if (e.currentTarget.src !== fallback) {
                          e.currentTarget.src = fallback
                        }
                      }}
                    />
                    {act.category && (
                      <span className="absolute left-2.5 top-2.5 rounded-md bg-white/95 px-2 py-0.5 text-[10.5px] font-bold text-emerald-800 shadow-sm backdrop-blur-sm">
                        {act.category}
                      </span>
                    )}
                    <span className="gd-htl-dash-room-price">
                      NPR {actPrice.toLocaleString()}
                      <small>/person</small>
                    </span>
                  </div>
                  <div className="gd-htl-dash-room-info">
                    <h4>{act.name || `Experience #${idx + 1}`}</h4>
                    <p>
                      <MapPin className="h-3 w-3 inline mr-1 text-slate-400" />
                      {act.destination || act.location || 'Nepal'}
                      {act.duration ? ` · ${act.duration}` : ''}
                    </p>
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
            <h2>Recent experience bookings</h2>
            <Link to="/provider/bookings" className="gd-htl-dash-sublink">View all</Link>
          </div>
          {loading ? (
            <p className="gd-ops-empty">Loading bookings...</p>
          ) : recent.length === 0 ? (
            <p className="gd-ops-empty">No traveller bookings yet. When tourists book your activities, they will appear here.</p>
          ) : (
            <ul className="gd-htl-dash-list">
              {recent.map((b) => (
                <li key={b.id || b._id}>
                  <span className="gd-htl-dash-guest-avatar" style={{ background: '#7c3aed' }}>
                    {(b.tourist?.name || b.touristName || 'T').charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong className="block truncate">{b.tourist?.name || b.touristName || 'Traveller'}</strong>
                    <small className="gd-htl-dash-guest-sub truncate">
                      {b.activity?.name || b.package?.name || b.title || 'Adventure Experience'} · {money(b.totalAmount || b.price)}
                    </small>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <time className="block text-xs opacity-70">
                      {String(b.date || b.startDate || b.createdAt || '').slice(0, 10) || '—'}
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
              Quick provider actions
            </h2>
          </div>
          <div className="gd-htl-dash-actions">
            <Link to="/provider/activities">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-green">
                  <Compass size={15} />
                </span>
                Manage activities
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link to="/provider/packages">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-blue">
                  <Package size={15} />
                </span>
                Edit holiday packages
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link to="/provider/bookings">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-amber">
                  <ClipboardList size={15} />
                </span>
                Booking requests
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link to="/provider/chat">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-purple">
                  <MessageSquare size={15} />
                </span>
                Customer chat
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
            <Link to="/provider/policy">
              <span className="gd-htl-action-label">
                <span className="gd-htl-action-icon is-teal">
                  <FileText size={15} />
                </span>
                Cancellation policies
              </span>
              <ChevronRight className="h-3.5 w-3.5 opacity-60" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}



