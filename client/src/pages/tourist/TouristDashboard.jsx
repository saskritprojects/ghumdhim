import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Heart,
  LifeBuoy,
  Map,
  MapPin,
  Package,
  ShieldCheck,
  Briefcase,
  Star,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import { StatusBadge } from '../../components/dashboard/DashPrimitives'
import TravelAnalyticsSection from '../../components/dashboard/TravelAnalyticsSection'
import UpcomingHolidaysSection from '../../components/dashboard/UpcomingHolidaysSection'
import chatbotIcon from '../../assets/chatbot.png'

const NEPAL_DESTINATIONS = [
  {
    name: 'Pokhara',
    slug: 'pokhara',
    subtitle: 'Phewa Lake & Annapurna reflections',
    tag: 'Nature & Adventure',
    image: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=800&q=80',
    fallback: 'https://images.unsplash.com/photo-1589182373726-e4f658ab50f0?auto=format&fit=crop&w=800&q=80',
    link: '/destinations',
  },
  {
    name: 'Kathmandu',
    slug: 'kathmandu',
    subtitle: 'UNESCO Heritage & Ancient Temples',
    tag: 'Cultural Heritage',
    image: 'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=800&q=80',
    fallback: 'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=800&q=80',
    link: '/destinations',
  },
  {
    name: 'Everest Region',
    slug: 'everest',
    subtitle: 'Khumbu Valley & Sherpa Trails',
    tag: 'Alpine Trekking',
    image: 'https://images.unsplash.com/photo-1585409677983-0f6c41ca9c3b?auto=format&fit=crop&w=800&q=80',
    fallback: 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=80',
    link: '/destinations',
  },
  {
    name: 'Chitwan Safari',
    slug: 'chitwan',
    subtitle: 'Rhino Safaris & River Sunset',
    tag: 'Wildlife Adventure',
    image: 'https://images.unsplash.com/photo-1575550959106-5a7defe28b56?auto=format&fit=crop&w=800&q=80',
    fallback: 'https://images.unsplash.com/photo-1557050543-4d5f4e07ef46?auto=format&fit=crop&w=800&q=80',
    link: '/destinations',
  },
]

function DestinationCardItem({ dest }) {
  const [imgSrc, setImgSrc] = useState(dest.image)

  return (
    <Link to={dest.link} className="gd-tdash-dest-card">
      <div className="gd-tdash-dest-img-wrap">
        <img
          src={imgSrc}
          alt={dest.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          crossOrigin="anonymous"
          onError={() => {
            if (dest.fallback && imgSrc !== dest.fallback) {
              setImgSrc(dest.fallback)
            } else {
              setImgSrc('https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80')
            }
          }}
        />
        <span className="gd-tdash-dest-tag">{dest.tag}</span>
      </div>
      <div className="gd-tdash-dest-info">
        <h3>{dest.name}</h3>
        <p>{dest.subtitle}</p>
      </div>
    </Link>
  )
}

function listFrom(res, keys) {
  if (!res?.ok) return []
  const d = res.data
  if (Array.isArray(d)) return d
  for (const k of keys) {
    if (Array.isArray(d?.[k])) return d[k]
  }
  return []
}

function tripPlace(trip) {
  return trip?.destinations?.[0]?.name || trip?.prefs?.startingLocation || 'Nepal'
}

function getDestinationPhoto(name) {
  if (!name) return 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=600&q=80'
  const lower = String(name).toLowerCase()
  if (lower.includes('pokhara') || lower.includes('phewa') || lower.includes('sarangkot')) {
    return 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=600&q=80'
  }
  if (lower.includes('kathmandu') || lower.includes('thamel') || lower.includes('patan') || lower.includes('bhaktapur')) {
    return 'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=600&q=80'
  }
  if (lower.includes('everest') || lower.includes('khumbu') || lower.includes('namche') || lower.includes('ebc')) {
    return 'https://images.unsplash.com/photo-1585409677983-0f6c41ca9c3b?auto=format&fit=crop&w=600&q=80'
  }
  if (lower.includes('chitwan') || lower.includes('sauraha') || lower.includes('safari')) {
    return 'https://images.unsplash.com/photo-1575550959106-5a7defe28b56?auto=format&fit=crop&w=600&q=80'
  }
  if (lower.includes('annapurna') || lower.includes('manang') || lower.includes('mustang') || lower.includes('jomsom')) {
    return 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=600&q=80'
  }
  if (lower.includes('lumbini') || lower.includes('buddha')) {
    return 'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=600&q=80'
  }
  return 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=600&q=80'
}

function tripImage(trip) {
  return trip?.destinations?.[0]?.image || getDestinationPhoto(tripPlace(trip))
}

function getBookingPhoto(b) {
  if (b.hotel?.images?.[0] || b.hotel?.image) return b.hotel.images?.[0] || b.hotel.image
  if (b.package?.images?.[0] || b.package?.image) return b.package.images?.[0] || b.package.image
  if (b.activity?.images?.[0] || b.activity?.image) return b.activity.images?.[0] || b.activity.image
  if (b.guide?.image || b.guide?.avatar) return b.guide.image || b.guide.avatar
  if (b.image) return b.image
  const type = String(b.type || '').toLowerCase()
  if (type === 'hotel') return 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=400&q=80'
  if (type === 'guide') return 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=400&q=80'
  if (type === 'activity') return 'https://images.unsplash.com/photo-1533130061792-64b345e4a833?auto=format&fit=crop&w=400&q=80'
  return 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=400&q=80'
}

function bookingTitle(b) {
  return (
    b.title ||
    b.package?.name ||
    b.hotel?.name ||
    b.guide?.name ||
    b.activity?.name ||
    `${b.type || 'Booking'}`
  )
}

function bookingWhen(b) {
  const start = b.checkIn || b.startDate || b.date
  if (!start) return b.type || 'booking'
  try {
    return new Date(start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  } catch {
    return String(start).slice(0, 10)
  }
}

export default function TouristDashboard() {
  const { token, user } = useAuth()
  const [trips, setTrips] = useState([])
  const [bookings, setBookings] = useState([])
  const [wishlistCount, setWishlistCount] = useState(0)
  const [loading, setLoading] = useState(true)

  const firstName = user?.name?.split(' ')[0] || 'traveller'
  const dateParts = useMemo(() => {
    const d = new Date()
    const dayName = d.toLocaleDateString(undefined, { weekday: 'long' })
    const dayNum = d.toLocaleDateString(undefined, { day: 'numeric' })
    const monthName = d.toLocaleDateString(undefined, { month: 'long' })
    return { dayName, dayNum, monthName }
  }, [])


  useEffect(() => {
    let cancelled = false
    async function load() {
      const [tripsRes, bookingsRes, wishlistRes] = await Promise.all([
        apiFetch('/api/trips', { token }),
        apiFetch('/api/bookings', { token }),
        apiFetch('/api/wishlist', { token }),
      ])
      if (cancelled) return
      setTrips(listFrom(tripsRes, ['items', 'trips']))
      setBookings(listFrom(bookingsRes, ['items', 'bookings']))
      setWishlistCount(listFrom(wishlistRes, ['items', 'wishlist']).length)
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [token])

  const recentTrips = trips.slice(0, 4)
  const recentBookings = bookings.slice(0, 4)

  const bookingsByStatus = useMemo(() => {
    const counts = {}
    bookings.forEach((b) => {
      const s = String(b.status || 'pending')
      counts[s] = (counts[s] || 0) + 1
    })
    const colorMap = {
      pending: '#c49212',
      confirmed: '#2f6b4f',
      completed: '#1e6aa8',
      cancelled: '#dc2626',
      rejected: '#ea580c',
      checked_in: '#0891b2',
    }
    return Object.entries(counts).map(([label, value]) => ({
      label: label.replace(/_/g, ' '),
      value,
      color: colorMap[label] || '#6d28d9',
    }))
  }, [bookings])

  const bookingsByType = useMemo(() => {
    const counts = {}
    bookings.forEach((b) => {
      const t = String(b.type || 'other')
      counts[t] = (counts[t] || 0) + 1
    })
    const colorMap = { hotel: '#1e6aa8', guide: '#2f6b4f', activity: '#c49212', package: '#6d28d9' }
    return Object.entries(counts).map(([label, value]) => ({
      label: label.charAt(0).toUpperCase() + label.slice(1),
      value,
      color: colorMap[label] || '#ea580c',
    }))
  }, [bookings])

  const completedBookings = useMemo(
    () => bookings.filter((b) => String(b.status).toLowerCase() === 'completed').length,
    [bookings]
  )
  const upcomingBookings = useMemo(
    () => bookings.filter((b) => ['confirmed', 'pending', 'accepted'].includes(String(b.status).toLowerCase())).length,
    [bookings]
  )

  const previewStatusData = [
    { label: 'Hotels', value: 45, color: '#1e6aa8' },
    { label: 'Treks & Guides', value: 30, color: '#2f6b4f' },
    { label: 'Activities', value: 15, color: '#c49212' },
    { label: 'Packages', value: 10, color: '#6d28d9' },
  ]
  const previewSeasons = [
    { label: 'Autumn (Sep-Nov)', value: 95, color: '#2f6b4f' },
    { label: 'Spring (Mar-May)', value: 85, color: '#1e6aa8' },
    { label: 'Winter (Dec-Feb)', value: 45, color: '#c49212' },
    { label: 'Monsoon (Jun-Aug)', value: 25, color: '#ea580c' },
  ]

  return (
    <div>
      {/* Hello Mast - Authentic design system */}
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

        {/* Middle Main Row: Username on left, bot rolling horizontally in between, and Plan a trip on right */}
        <div className="gd-tdash-hello-main">
          <div className="gd-tdash-welcome-title-wrap">
            <h1>Welcome back, {firstName}</h1>
          </div>

          <div className="gd-tdash-bot-track">
            <Link
              to="/tourist/ai"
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
            <Link to="/plan" className="gd-tdash-plan-btn">
              Plan a trip
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Bottom: Subtitle */}
        <div className="gd-tdash-hello-bottom">
          <span className="gd-tdash-hello-sub">
            Your trips, bookings, and saved places — in one desk.
          </span>
        </div>
      </section>

      {/* KPI Stats Strip */}
      <div className="gd-tdash-stats">
        <Link to="/tourist/trips" className="gd-tdash-stat">
          <div>
            <b>{loading ? '—' : trips.length}</b>
            <small>Trips</small>
          </div>
          <i><Map className="h-4 w-4" /></i>
        </Link>
        <Link to="/tourist/bookings" className="gd-tdash-stat is-blue">
          <div>
            <b>{loading ? '—' : bookings.length}</b>
            <small>Bookings</small>
          </div>
          <i><BookOpen className="h-4 w-4" /></i>
        </Link>
        <Link to="/tourist/wishlist" className="gd-tdash-stat is-yellow">
          <div>
            <b>{loading ? '—' : wishlistCount}</b>
            <small>Wishlist</small>
          </div>
          <i><Heart className="h-4 w-4" /></i>
        </Link>
        <div className="gd-tdash-stat is-green">
          <div>
            <b>{loading ? '—' : completedBookings}</b>
            <small>Completed</small>
          </div>
          <i><CheckCircle2 className="h-4 w-4" /></i>
        </div>
        <div className="gd-tdash-stat is-purple">
          <div>
            <b>{loading ? '—' : upcomingBookings}</b>
            <small>Upcoming</small>
          </div>
          <i><Clock className="h-4 w-4" /></i>
        </div>
      </div>

      {/* Below the stats card: Target Travel Analytics & Activity Showcase */}
      <TravelAnalyticsSection
        trips={trips}
        bookings={bookings}
        wishlistCount={wishlistCount}
      />

      {/* Upcoming Holidays & Festival Forecast Section */}
      <UpcomingHolidaysSection />

      {/* Featured Nepal Destination Cards with Photography */}
      <section className="gd-tdash-destinations-strip mt-4">
        <div className="gd-tdash-sec-head">
          <div>
            <h2>Explore Nepal Destinations</h2>
            <p>Hand-picked routes with verified hotels, guides, and adventure operators</p>
          </div>
          <Link to="/destinations" className="gd-tdash-see-all">
            Browse all <ArrowRight className="h-3.5 w-3.5 inline ml-0.5" />
          </Link>
        </div>
        <div className="gd-tdash-dest-grid">
          {NEPAL_DESTINATIONS.map((dest) => (
            <DestinationCardItem key={dest.name} dest={dest} />
          ))}
        </div>
      </section>

      {/* Dashboard Quick Shortcuts Strip */}
      <div className="gd-tdash-panel mt-3">
        <h2>Shortcuts & Tools</h2>
        <div className="gd-tdash-actions">
          <Link to="/tourist/package" className="gd-tdash-action">
            <Package className="h-4 w-4" />
            <strong>Custom package</strong>
            <span>Build your own mix</span>
          </Link>
          <Link to="/tourist/ai" className="gd-tdash-action is-blue">
            <Sparkles className="h-4 w-4" />
            <strong>AI assistant</strong>
            <span>Ask about a route</span>
          </Link>
          <Link to="/tourist/calendar" className="gd-tdash-action is-yellow">
            <Calendar className="h-4 w-4" />
            <strong>Calendar</strong>
            <span>See trip dates</span>
          </Link>
          <Link to="/tourist/support" className="gd-tdash-action is-blue">
            <LifeBuoy className="h-4 w-4" />
            <strong>Support</strong>
            <span>Get assistance</span>
          </Link>
        </div>
      </div>
    </div>
  )
}

function TouristDonut({ data = [], total = 0, centerLabel, centerSub = 'total' }) {
  const filtered = data.filter((d) => Number(d.value) > 0)
  if (!filtered.length) {
    return (
      <div className="gd-tdash-donut-container is-empty">
        <p className="gd-tdash-chart-empty">No bookings recorded yet.</p>
      </div>
    )
  }

  const effectiveTotal = total || filtered.reduce((acc, curr) => acc + (Number(curr.value) || 0), 0) || 1
  const size = 92
  const strokeWidth = 13
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const cx = size / 2
  const cy = size / 2

  let accumulatedPercent = 0

  return (
    <div className="gd-tdash-donut-container">
      <div className="gd-tdash-donut-svg-wrap">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Booking status distribution">
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={strokeWidth}
          />
          {filtered.map((item, idx) => {
            const val = Number(item.value) || 0
            const percent = val / effectiveTotal
            const strokeDasharray = `${percent * circumference} ${circumference}`
            const strokeDashoffset = -(accumulatedPercent * circumference)
            accumulatedPercent += percent

            return (
              <circle
                key={idx}
                cx={cx}
                cy={cy}
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth={strokeWidth}
                strokeDasharray={strokeDasharray}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="butt"
                transform={`rotate(-90 ${cx} ${cy})`}
              >
                <title>{`${item.label}: ${item.value}`}</title>
              </circle>
            )
          })}
          <text x={cx} y={cy - 2} textAnchor="middle" dominantBaseline="middle" className="gd-tdash-donut-num">
            {centerLabel ?? effectiveTotal}
          </text>
          <text x={cx} y={cy + 11} textAnchor="middle" dominantBaseline="middle" className="gd-tdash-donut-sub">
            {centerSub}
          </text>
        </svg>
      </div>

      <ul className="gd-tdash-donut-legend">
        {filtered.map((item, idx) => (
          <li key={idx} className="gd-tdash-donut-legend-item">
            <span className="gd-tdash-legend-dot" style={{ backgroundColor: item.color }} />
            <span className="gd-tdash-legend-name" title={item.label}>{item.label}</span>
            <strong className="gd-tdash-legend-count">{item.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}

function TouristHBar({ data = [] }) {
  const filtered = data.filter((d) => Number(d.value) > 0)
  if (!filtered.length) {
    return (
      <div className="gd-tdash-hbar-container is-empty">
        <p className="gd-tdash-chart-empty">No category data yet.</p>
      </div>
    )
  }
  const max = Math.max(1, ...filtered.map((d) => Number(d.value) || 0))

  return (
    <div className="gd-tdash-hbar-container">
      {filtered.map((entry, i) => {
        const val = Number(entry.value) || 0
        const pct = Math.max(8, Math.min(100, Math.round((val / max) * 100)))
        return (
          <div className="gd-tdash-hbar-row" key={i}>
            <span className="gd-tdash-hbar-label" title={entry.label}>{entry.label}</span>
            <div className="gd-tdash-hbar-track">
              <span className="gd-tdash-hbar-fill" style={{ width: `${pct}%`, backgroundColor: entry.color }} />
            </div>
            <strong className="gd-tdash-hbar-val">{val}</strong>
          </div>
        )
      })}
    </div>
  )
}

function TouristActivityCard({ icon, label, value, color }) {
  return (
    <div className="gd-tdash-footprint-card">
      <div className="gd-tdash-footprint-top">
        <span className="gd-tdash-footprint-icon" style={{ color, backgroundColor: `${color}15` }}>
          {icon}
        </span>
        <strong className="gd-tdash-footprint-val" style={{ color }}>{value}</strong>
      </div>
      <span className="gd-tdash-footprint-lbl" title={label}>{label}</span>
    </div>
  )
}
