import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Map,
  BookOpen,
  Heart,
  CheckCircle2,
  Clock,
  Sparkles,
  TrendingUp,
  CreditCard,
  Compass,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import TravelAnalyticsSection from '../../components/dashboard/TravelAnalyticsSection'

function listFrom(res, keys) {
  if (!res?.ok) return []
  const d = res.data
  if (Array.isArray(d)) return d
  for (const k of keys) {
    if (Array.isArray(d?.[k])) return d[k]
  }
  return []
}

export default function TouristAnalyticsPage() {
  const { token, user } = useAuth()
  const [trips, setTrips] = useState([])
  const [bookings, setBookings] = useState([])
  const [wishlistCount, setWishlistCount] = useState(0)
  const [loading, setLoading] = useState(true)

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
    return () => {
      cancelled = true
    }
  }, [token])

  const completedBookings = useMemo(
    () =>
      bookings.filter((b) => String(b.status).toLowerCase() === 'completed')
        .length,
    [bookings]
  )

  const upcomingBookings = useMemo(
    () =>
      bookings.filter((b) =>
        ['confirmed', 'pending', 'accepted', 'upcoming'].includes(
          String(b.status).toLowerCase()
        )
      ).length,
    [bookings]
  )

  const dateParts = useMemo(() => {
    const d = new Date()
    const dayName = d.toLocaleDateString(undefined, { weekday: 'long' })
    const dayNum = d.toLocaleDateString(undefined, { day: 'numeric' })
    const monthName = d.toLocaleDateString(undefined, { month: 'long' })
    return { dayName, dayNum, monthName }
  }, [])

  return (
    <div className="gd-tourist-analytics-page">
      {/* Hello Masthead */}
      <section className="gd-tdash-hello">
        <div className="gd-tdash-hello-top">
          <div className="gd-tdash-date-badge" title="Today">
            <span className="gd-tdash-date-fg">
              <span className="gd-tdash-date-green">{dateParts.dayName}</span>
              <span className="gd-tdash-date-green">{dateParts.dayNum}</span>
              <span className="gd-tdash-date-blue">{dateParts.monthName}</span>
            </span>
          </div>
        </div>
        <div className="gd-tdash-hello-main">
          <div className="gd-tdash-welcome-title-wrap">
            <h1>Travel Analytics & Reports</h1>
          </div>
          <div className="gd-tdash-hello-cta">
            <Link to="/plan" className="gd-tdash-plan-btn">
              Plan new trip
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
        <div className="gd-tdash-hello-bottom">
          <span className="gd-tdash-hello-sub">
            Detailed metrics on your Nepal trip planning, booking distribution, and travel velocity.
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
          <i>
            <Map className="h-4 w-4" />
          </i>
        </Link>
        <Link to="/tourist/bookings" className="gd-tdash-stat is-blue">
          <div>
            <b>{loading ? '—' : bookings.length}</b>
            <small>Bookings</small>
          </div>
          <i>
            <BookOpen className="h-4 w-4" />
          </i>
        </Link>
        <Link to="/tourist/wishlist" className="gd-tdash-stat is-yellow">
          <div>
            <b>{loading ? '—' : wishlistCount}</b>
            <small>Wishlist</small>
          </div>
          <i>
            <Heart className="h-4 w-4" />
          </i>
        </Link>
        <div className="gd-tdash-stat is-green">
          <div>
            <b>{loading ? '—' : completedBookings}</b>
            <small>Completed</small>
          </div>
          <i>
            <CheckCircle2 className="h-4 w-4" />
          </i>
        </div>
        <div className="gd-tdash-stat is-purple">
          <div>
            <b>{loading ? '—' : upcomingBookings}</b>
            <small>Upcoming</small>
          </div>
          <i>
            <Clock className="h-4 w-4" />
          </i>
        </div>
      </div>

      {/* Below the Stats Card: The exact Travel Analytics Suite */}
      <TravelAnalyticsSection
        trips={trips}
        bookings={bookings}
        wishlistCount={wishlistCount}
      />

      {/* Extra deep dive insights banner */}
      <div className="gd-ta-deep-insights-grid mt-4">
        <div className="gd-ta-insight-card">
          <div className="gd-ta-insight-icon is-green">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <h4>100% Verified Providers</h4>
            <p>Every hotel, trek guide, and safari operator on GhumDhim is vetted by Nepal Tourism standards.</p>
          </div>
        </div>

        <div className="gd-ta-insight-card">
          <div className="gd-ta-insight-icon is-blue">
            <Sparkles className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h4>AI Smart Scheduling</h4>
            <p>Routes and stays are checked for elevation, seasonal viability, and road conditions in real time.</p>
          </div>
        </div>

        <div className="gd-ta-insight-card">
          <div className="gd-ta-insight-icon is-amber">
            <CreditCard className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <h4>Khalti Secured Escrow</h4>
            <p>Instant online checkout and downloadable GST-compliant tax invoices for all booked services.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
