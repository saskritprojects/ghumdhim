import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Compass,
  CreditCard,
  Heart,
  LifeBuoy,
  Map as MapIcon,
  Package,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import { bookingDisplayName } from '../../utils/bookingDisplayName'
import { resolveMediaUrl } from '../../utils/mediaUrl'
import LiveWeatherSection from '../../components/dashboard/LiveWeatherSection'
import UpcomingHolidaysSection from '../../components/dashboard/UpcomingHolidaysSection'
import {
  DASH_PALETTE,
  ModernAreaChart,
  ModernDashHeader,
  ModernDonutChart,
  ModernKpiCard,
  ModernMultiBarChart,
  ModernProgressList,
  ModernRingGauge,
  fmtCompact,
  fmtNpr,
  fmtNprCompact,
} from '../../components/dashboard/ModernDashboard'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function listFrom(res, keys) {
  if (!res?.ok) return []
  const d = res.data
  if (Array.isArray(d)) return d
  for (const k of keys) {
    if (Array.isArray(d?.[k])) return d[k]
  }
  return []
}

function fmtWhen(value) {
  if (!value) return 'Date pending'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return String(value)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export default function TouristDashboard() {
  const { token, user } = useAuth()
  const [trips, setTrips] = useState([])
  const [bookings, setBookings] = useState([])
  const [wishlistCount, setWishlistCount] = useState(0)
  const [destinations, setDestinations] = useState([])
  const [loading, setLoading] = useState(true)

  const firstName = user?.name?.split(' ')[0] || 'Traveller'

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
    return () => {
      cancelled = true
    }
  }, [token])

  const totalSpend = useMemo(
    () =>
      bookings
        .filter((b) => !['cancelled', 'rejected'].includes(String(b.status || '').toLowerCase()))
        .reduce((sum, b) => sum + (Number(b.paidAmount || b.totalAmount) || 0), 0),
    [bookings]
  )

  const completedBookings = useMemo(
    () => bookings.filter((b) => String(b.status || '').toLowerCase() === 'completed').length,
    [bookings]
  )
  const upcomingBookings = useMemo(
    () =>
      bookings.filter((b) =>
        ['confirmed', 'pending', 'accepted'].includes(String(b.status || '').toLowerCase())
      ).length,
    [bookings]
  )
  const paidBookings = useMemo(
    () => bookings.filter((b) => String(b.paymentStatus || '').toLowerCase() === 'paid').length,
    [bookings]
  )
  const unpaidActive = useMemo(
    () =>
      bookings.filter(
        (b) =>
          !['paid', 'refunded'].includes(String(b.paymentStatus || '').toLowerCase()) &&
          !['cancelled', 'rejected', 'completed'].includes(String(b.status || '').toLowerCase()) &&
          Number(b.totalAmount) > 0
      ).length,
    [bookings]
  )
  const cancelledBookings = useMemo(
    () =>
      bookings.filter((b) =>
        ['cancelled', 'rejected'].includes(String(b.status || '').toLowerCase())
      ).length,
    [bookings]
  )

  const monthlySpendSeries = useMemo(() => {
    const map = new Map()
    bookings.forEach((b) => {
      if (['cancelled', 'rejected'].includes(String(b.status || '').toLowerCase())) return
      const d = new Date(b.createdAt || b.startDate || b.checkIn || Date.now())
      if (Number.isNaN(d.getTime())) return
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      const label = `${MONTHS[d.getMonth()]} '${String(d.getFullYear()).slice(-2)}`
      const prev = map.get(key) || { label, value: 0 }
      prev.value += Number(b.paidAmount || b.totalAmount) || 0
      map.set(key, prev)
    })
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([, v]) => v)
  }, [bookings])

  const categoryBars = useMemo(() => {
    const counts = { Hotel: 0, Guide: 0, Activity: 0, Package: 0 }
    bookings.forEach((b) => {
      const t = String(b.type || '').toLowerCase()
      if (t === 'hotel') counts.Hotel += 1
      else if (t === 'guide') counts.Guide += 1
      else if (t === 'activity') counts.Activity += 1
      else if (t === 'package') counts.Package += 1
    })
    return [
      { label: 'Hotel', value: counts.Hotel, color: '#2f8f5b' },
      { label: 'Guide', value: counts.Guide, color: '#3b82f6' },
      { label: 'Activity', value: counts.Activity, color: '#0d9488' },
      { label: 'Package', value: counts.Package, color: '#f59e0b' },
    ]
  }, [bookings])

  const categorySpendDonut = useMemo(() => {
    const totals = { Hotel: 0, Guide: 0, Activity: 0, Package: 0 }
    bookings.forEach((b) => {
      if (['cancelled', 'rejected'].includes(String(b.status || '').toLowerCase())) return
      const t = String(b.type || '').toLowerCase()
      const amt = Number(b.paidAmount || b.totalAmount) || 0
      if (t === 'hotel') totals.Hotel += amt
      else if (t === 'guide') totals.Guide += amt
      else if (t === 'activity') totals.Activity += amt
      else if (t === 'package') totals.Package += amt
    })
    return [
      { label: 'Hotels', value: totals.Hotel, color: '#2f8f5b' },
      { label: 'Guides', value: totals.Guide, color: '#3b82f6' },
      { label: 'Activities', value: totals.Activity, color: '#0d9488' },
      { label: 'Packages', value: totals.Package, color: '#f59e0b' },
    ]
  }, [bookings])

  const statusProgress = useMemo(() => {
    const total = Math.max(1, bookings.length)
    const map = new Map()
    bookings.forEach((b) => {
      const k = String(b.status || 'pending').toLowerCase()
      map.set(k, (map.get(k) || 0) + 1)
    })
    const colorMap = {
      completed: '#2f8f5b',
      confirmed: '#0d9488',
      accepted: '#3b82f6',
      pending: '#f59e0b',
      cancelled: '#e1574c',
      rejected: '#e1574c',
    }
    return [...map.entries()].map(([k, val], i) => ({
      label: k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g, ' '),
      value: val,
      display: String(val),
      share: Math.round((val / total) * 100),
      color: colorMap[k] || DASH_PALETTE[i % DASH_PALETTE.length],
    }))
  }, [bookings])

  const statusAttentionBars = useMemo(
    () => [
      { label: 'Upcoming', value: upcomingBookings, color: '#3b82f6' },
      { label: 'Unpaid', value: unpaidActive, color: '#f59e0b' },
      { label: 'Completed', value: completedBookings, color: '#2f8f5b' },
      { label: 'Cancelled', value: cancelledBookings, color: '#e1574c' },
    ],
    [upcomingBookings, unpaidActive, completedBookings, cancelledBookings]
  )

  const totalB = bookings.length
  const completedPct = totalB ? Math.round((completedBookings / totalB) * 100) : 0
  const paidPct = totalB ? Math.round((paidBookings / totalB) * 100) : 0
  const upcomingPct = totalB ? Math.round((upcomingBookings / totalB) * 100) : 0
  const savedPct = totalB + wishlistCount ? Math.round((wishlistCount / (totalB + wishlistCount)) * 100) : 0

  const topBookings = useMemo(() => bookings.slice(0, 5), [bookings])

  return (
    <div className="gd-mdash">
      <ModernDashHeader
        icon={Compass}
        titleBold={`Welcome back, ${firstName}`}
        titleLight="· Overview"
        subtitle="Your trips, bookings, NPR spend, and saved places across Nepal."
        secondaryAction={
          <Link to="/tourist/ai" className="gd-mdash-cta gd-mdash-cta--ghost">
            <Sparkles className="h-3.5 w-3.5" />
            Ask AI
          </Link>
        }
        cta={
          <Link to="/plan" className="gd-mdash-cta">
            Plan a trip
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {/* 4-Card KPI Strip */}
      <div className="gd-mdash-kpis">
        <ModernKpiCard
          label="Total Spend"
          value={loading ? '—' : fmtNprCompact(totalSpend)}
          delta={loading ? null : `${paidBookings} paid`}
          deltaTone="good"
          caption="Active & completed bookings (NPR)"
          to="/tourist/payments"
        />
        <ModernKpiCard
          label="Total Bookings"
          value={loading ? '—' : fmtCompact(totalB)}
          delta={loading ? null : `${upcomingBookings} upcoming`}
          deltaTone="good"
          caption={`${completedBookings} completed trips`}
          to="/tourist/bookings"
        />
        <ModernKpiCard
          label="Planned Trips"
          value={loading ? '—' : fmtCompact(trips.length)}
          delta={loading ? null : trips.length > 0 ? 'Itineraries ready' : 'Plan one'}
          deltaTone="muted"
          caption="Custom & AI-generated itineraries"
          to="/tourist/trips"
        />
        <ModernKpiCard
          label="Saved Wishlist"
          value={loading ? '—' : fmtCompact(wishlistCount)}
          delta={loading ? null : unpaidActive > 0 ? `${unpaidActive} unpaid` : 'All settled'}
          deltaTone={unpaidActive > 0 ? 'warn' : 'good'}
          caption="Saved places, stays, guides & packages"
          to="/tourist/wishlist"
        />
      </div>

      {/* Performance Overview */}
      <section className="gd-mdash-card">
        <div className="gd-mdash-card-head">
          <h2 className="gd-mdash-card-title">
            Travel <span>Overview</span>
          </h2>
          <Link to="/tourist/analytics" className="gd-mdash-chip">
            Full analytics
          </Link>
        </div>

        <div className="gd-mdash-overview-grid">
          <div className="gd-mdash-chart-box">
            <div className="gd-mdash-chart-hero">
              <div className="gd-mdash-chart-hero-stat">
                <strong>{loading ? '—' : fmtNprCompact(totalSpend)}</strong>
                <small>Booking Spend (NPR)</small>
              </div>
              <span className="gd-mdash-chip gd-mdash-chip--good">NPR</span>
            </div>
            {loading ? (
              <div className="gd-mdash-chart-empty">Loading chart…</div>
            ) : (
              <ModernAreaChart
                data={monthlySpendSeries}
                color="#2f8f5b"
                formatValue={fmtNpr}
                gradientId="gdTouristSpendArea"
                emptyText="Book a hotel, guide, activity, or package to see your spend trend."
              />
            )}
          </div>

          <div className="gd-mdash-chart-box">
            <div className="gd-mdash-chart-hero">
              <div className="gd-mdash-chart-hero-stat">
                <strong>{loading ? '—' : fmtCompact(totalB)}</strong>
                <small>Bookings by Type</small>
              </div>
              <span className="gd-mdash-chip">Mix</span>
            </div>
            {loading ? (
              <div className="gd-mdash-chart-empty">Loading chart…</div>
            ) : (
              <ModernMultiBarChart
                data={categoryBars}
                formatValue={(v) => `${v} booking${v === 1 ? '' : 's'}`}
              />
            )}
          </div>
        </div>
      </section>

      {/* Middle 2-Column Section */}
      <div className="gd-mdash-grid-2">
        <div className="gd-mdash-stack">
          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">
                Recent Bookings <span>· NPR</span>
              </h2>
              <Link to="/tourist/bookings" className="gd-mdash-chip">
                View all
              </Link>
            </div>
            <div className="gd-mdash-ranked">
              {topBookings.length === 0 ? (
                <p className="gd-mdash-card-sub">No bookings yet. Explore Nepal to get started.</p>
              ) : (
                topBookings.map((b, i) => (
                  <Link
                    to="/tourist/bookings"
                    className="gd-mdash-ranked-row"
                    key={b._id || b.id}
                  >
                    <span
                      className="gd-mdash-icon-dot"
                      style={{ background: DASH_PALETTE[i % DASH_PALETTE.length] }}
                    >
                      {String(b.type || 'B')[0].toUpperCase()}
                    </span>
                    <div className="gd-mdash-ranked-copy">
                      <strong>{bookingDisplayName(b)}</strong>
                      <small>{fmtWhen(b.startDate || b.checkIn || b.createdAt)}</small>
                    </div>
                    <span className="gd-mdash-ranked-val">
                      {fmtNprCompact(b.paidAmount || b.totalAmount || 0)}
                    </span>
                    <span className="gd-mdash-ranked-tag">
                      {String(b.status || 'pending').replace(/_/g, ' ')}
                    </span>
                  </Link>
                ))
              )}
            </div>
          </section>

          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">
                Status <span>Comparison</span>
              </h2>
              <span className="gd-mdash-chip">{totalB} total</span>
            </div>
            <ModernProgressList
              items={statusProgress}
              emptyText="No booking status breakdown yet."
            />
          </section>

          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">
                Travel Insights <span>· Key Ratios</span>
              </h2>
              <span className="gd-mdash-chip">{trips.length} trips</span>
            </div>
            <div className="gd-mdash-gauges">
              <ModernRingGauge
                label="Completed"
                subtitle={`${completedBookings} of ${totalB}`}
                pct={completedPct}
                color="#2f8f5b"
              />
              <ModernRingGauge
                label="Paid via Khalti"
                subtitle={`${paidBookings} settled`}
                pct={paidPct}
                color="#3b82f6"
              />
              <ModernRingGauge
                label="Upcoming"
                subtitle={`${upcomingBookings} active`}
                pct={upcomingPct}
                color="#0d9488"
              />
              <ModernRingGauge
                label="Wishlist Ratio"
                subtitle={`${wishlistCount} saved`}
                pct={savedPct}
                color="#f59e0b"
              />
            </div>
          </section>

          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">
                Spend Breakdown <span>· NPR</span>
              </h2>
              <Link to="/tourist/payments" className="gd-mdash-chip">
                Payments
              </Link>
            </div>
            <ModernDonutChart
              data={categorySpendDonut}
              centerValue={fmtNprCompact(totalSpend)}
              centerLabel="Total spend"
              formatValue={fmtNprCompact}
              emptyText="Book a hotel, guide, activity, or package to see your spend breakdown."
            />
          </section>
        </div>

        <div className="gd-mdash-stack">
          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <div className="gd-mdash-card-title-group">
                <h2 className="gd-mdash-card-title">What Needs Attention</h2>
                <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
              </div>
              <span
                className={`gd-mdash-chip ${
                  unpaidActive > 0 ? 'gd-mdash-chip--warn' : 'gd-mdash-chip--good'
                }`}
              >
                {unpaidActive} unpaid
              </span>
            </div>
            <div className="gd-mdash-callout">
              <strong>
                {unpaidActive > 0
                  ? `${unpaidActive} active booking(s) need payment`
                  : 'No overdue payments'}
              </strong>
              <span>
                {unpaidActive > 0
                  ? 'Pay within 30 minutes of booking to avoid auto-cancellation.'
                  : 'All active bookings are settled or awaiting confirmation.'}
              </span>
            </div>
            <ModernMultiBarChart
              data={statusAttentionBars}
              height={180}
              formatValue={(v) => `${v} bookings`}
            />
          </section>

          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">Quick Actions</h2>
              <span className="gd-mdash-chip gd-mdash-chip--good">Tools</span>
            </div>
            <div className="gd-mdash-recs">
              <Link to="/tourist/package" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#2f8f5b' }}>
                  <Package className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Custom package builder</strong>
                  <span>Combine a hotel, guide, and activities into one plan.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#2f8f5b' }}>
                  Build
                </span>
              </Link>
              <Link to="/tourist/payments" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#d97706' }}>
                  <CreditCard className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Payments & invoices</strong>
                  <span>Track Khalti payments, countdowns, and refunds.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#d97706' }}>
                  {unpaidActive > 0 ? `${unpaidActive} due` : 'View'}
                </span>
              </Link>
              <Link to="/tourist/calendar" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#3b82f6' }}>
                  <Calendar className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Trip calendar</strong>
                  <span>See all upcoming dates, festivals, and check-ins.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#3b82f6' }}>
                  Open
                </span>
              </Link>
              <Link to="/tourist/support" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#0d9488' }}>
                  <LifeBuoy className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Support desk</strong>
                  <span>Get help with bookings, refunds, or itineraries.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#0d9488' }}>
                  Help
                </span>
              </Link>
            </div>
          </section>
          <section className="gd-mdash-card">
            <div className="gd-mdash-card-head">
              <h2 className="gd-mdash-card-title">Recommended Next Steps</h2>
              <span className="gd-mdash-chip gd-mdash-chip--good">For you</span>
            </div>
            <div className="gd-mdash-recs">
              <Link to="/plan" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#2f8f5b' }}>
                  <MapIcon className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Plan your next Nepal route</strong>
                  <span>Get weather-aware itineraries with daily NPR budgets.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#2f8f5b' }}>
                  Start
                </span>
              </Link>
              <Link to="/tourist/wishlist" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#e1574c' }}>
                  <Heart className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Review your saved items</strong>
                  <span>{wishlistCount} destination(s) and listings waiting.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#e1574c' }}>
                  {wishlistCount}
                </span>
              </Link>
              <Link to="/tourist/ai" className="gd-mdash-rec-row">
                <span className="gd-mdash-sq-icon" style={{ background: '#7c3aed' }}>
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="gd-mdash-rec-copy">
                  <strong>Ask GhumDhim AI</strong>
                  <span>Get packing tips, trekking seasons, and budget estimates.</span>
                </div>
                <span className="gd-mdash-rec-metric" style={{ color: '#7c3aed' }}>
                  Chat
                </span>
              </Link>
            </div>
          </section>
        </div>
      </div>

      <LiveWeatherSection />
      <UpcomingHolidaysSection />

      {destinations.length > 0 ? (
        <section className="gd-tdash-destinations-strip">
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
              <Link
                to={`/destinations/${dest.slug || dest._id}`}
                key={dest._id || dest.slug}
                className="gd-tdash-dest-card"
              >
                <div className="gd-tdash-dest-img-wrap">
                  <img
                    src={resolveMediaUrl(dest.image)}
                    alt={dest.name}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                  />
                  {dest.category ? (
                    <span className="gd-tdash-dest-tag">{dest.category}</span>
                  ) : null}
                </div>
                <div className="gd-tdash-dest-info">
                  <h3>{dest.name}</h3>
                  <p>{dest.description?.slice(0, 60) || dest.region || 'Nepal'}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
