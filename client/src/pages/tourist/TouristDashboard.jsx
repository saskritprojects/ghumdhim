import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Heart,
  LifeBuoy,
  Map,
  Package,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import TravelAnalyticsSection from '../../components/dashboard/TravelAnalyticsSection'
import UpcomingHolidaysSection from '../../components/dashboard/UpcomingHolidaysSection'
import LiveWeatherSection from '../../components/dashboard/LiveWeatherSection'
import DashboardDateBadge from '../../components/dashboard/DashboardDateBadge'
import chatbotIcon from '../../assets/chatbot.png'


function listFrom(res, keys) {
  if (!res?.ok) return []
  const d = res.data
  if (Array.isArray(d)) return d
  for (const k of keys) {
    if (Array.isArray(d?.[k])) return d[k]
  }
  return []
}

export default function TouristDashboard() {
  const { token, user } = useAuth()
  const [trips, setTrips] = useState([])
  const [bookings, setBookings] = useState([])
  const [wishlistCount, setWishlistCount] = useState(0)
  const [destinations, setDestinations] = useState([])
  const [loading, setLoading] = useState(true)

  const firstName = user?.name?.split(' ')[0] || 'traveller'


  useEffect(() => {
    let cancelled = false
    async function load() {
      const [tripsRes, bookingsRes, wishlistRes, destRes] = await Promise.all([
        apiFetch('/api/trips', { token }),
        apiFetch('/api/bookings', { token }),
        apiFetch('/api/wishlist', { token }),
        apiFetch('/api/destinations?limit=4', { token }),
      ])
      if (cancelled) return
      setTrips(listFrom(tripsRes, ['items', 'trips']))
      setBookings(listFrom(bookingsRes, ['items', 'bookings']))
      setWishlistCount(listFrom(wishlistRes, ['items', 'wishlist']).length)
      setDestinations(listFrom(destRes, ['items', 'destinations']))
      setLoading(false)
    }
    load()
    return () => { cancelled = true }
  }, [token])



  const completedBookings = useMemo(
    () => bookings.filter((b) => String(b.status).toLowerCase() === 'completed').length,
    [bookings]
  )
  const upcomingBookings = useMemo(
    () => bookings.filter((b) => ['confirmed', 'pending', 'accepted'].includes(String(b.status).toLowerCase())).length,
    [bookings]
  )


  return (
    <div>
      {/* Hello Mast - Authentic design system */}
      <section className="gd-tdash-hello">
        {/* Top: Sharp rectangular date badge */}
        <div className="gd-tdash-hello-top">
          <DashboardDateBadge />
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

      <LiveWeatherSection />

      {/* Upcoming Holidays & Festival Forecast Section */}
      <UpcomingHolidaysSection />

      {/* Featured Nepal Destination Cards with Photography - from database */}
      {destinations.length > 0 && (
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
            {destinations.slice(0, 4).map((dest) => (
              <Link to={`/destinations/${dest.slug || dest._id}`} key={dest._id || dest.slug} className="gd-tdash-dest-card">
                <div className="gd-tdash-dest-img-wrap">
                  <img
                    src={dest.image || 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=800&q=80'}
                    alt={dest.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.src = 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80'
                    }}
                  />
                  {dest.category && <span className="gd-tdash-dest-tag">{dest.category}</span>}
                </div>
                <div className="gd-tdash-dest-info">
                  <h3>{dest.name}</h3>
                  <p>{dest.description?.slice(0, 60) || dest.region || 'Nepal'}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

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


