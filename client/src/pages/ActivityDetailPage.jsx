import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Check,
  Clock,
  Heart,
  MapPin,
  MessageCircle,
  Mountain,
  Navigation,
  Share2,
  Star,
  Users,
  X,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import Button from '../components/ui/Button'
import ActivityBookingModal from '../components/bookings/ActivityBookingModal'
import TripMap from '../components/maps/TripMap'
import { apiFetch, resolveApiUrl } from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useUserLocation } from '../context/LocationContext'
import { addToWishlist, canUseWishlist } from '../utils/wishlist'
import {
  estimateTravelTime,
  formatDistanceKm,
  formatDuration,
} from '../utils/travel'
import FrequentlyVisitingAi from '../components/recommendations/FrequentlyVisitingAi'

function SimilarActivityCard({ activity }) {
  if (!activity) return null
  const to = `/activities/${activity.id || activity.slug}`
  return (
    <Link
      to={to}
      className="group flex gap-2.5 overflow-hidden rounded-xl border border-[#e5e0d4] bg-white p-2 transition hover:border-[#2f6b4f]/45"
    >
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-[#ece7df]">
        {activity.image ? (
          <img
            src={activity.image}
            alt={activity.name}
            className="h-full w-full object-cover transition duration-400 group-hover:scale-105"
          />
        ) : null}
      </div>
      <div className="min-w-0 flex-1 py-0.5">
        <p className="line-clamp-2 text-[12px] font-semibold leading-snug text-[#1a1f16] group-hover:text-[#2f6b4f]">
          {activity.name}
        </p>
        <p className="mt-0.5 truncate text-[10px] text-[#6b6560]">
          {activity.category}
          {activity.duration ? ` · ${activity.duration}` : ''}
        </p>
        <p className="mt-1 text-[11px] font-bold text-[#1a1f16]">
          NPR {Number(activity.price || 0).toLocaleString()}
        </p>
      </div>
    </Link>
  )
}

export default function ActivityDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { token, isAuthenticated, user } = useAuth()
  const toast = useToast()
  const showWishlist = canUseWishlist(user?.role)
  const {
    lat: userLat,
    lng: userLng,
    placeName,
    streetAddress,
    status: locationStatus,
    toggleOrEnable,
  } = useUserLocation()

  const [activity, setActivity] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reviews, setReviews] = useState([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [reviewRating, setReviewRating] = useState('5')
  const [reviewComment, setReviewComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [similar, setSimilar] = useState([])
  const [wishlisted, setWishlisted] = useState(false)
  const [wishlistBusy, setWishlistBusy] = useState(false)
  const [bookingOpen, setBookingOpen] = useState(false)
  const [chatBusy, setChatBusy] = useState(false)
  const [mapActive, setMapActive] = useState(false)
  const [travelEta, setTravelEta] = useState(null)
  const [travelLoading, setTravelLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(resolveApiUrl(`/api/activities/${slug}`))
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Not found')
        if (!cancelled) {
          setActivity(data)
          setMapActive(false)
          window.scrollTo(0, 0)
        }
      } catch (err) {
        if (!cancelled) {
          setActivity(null)
          setError(err.message || 'Failed to load activity')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [slug])

  useEffect(() => {
    if (!activity?._id) {
      setReviews([])
      return undefined
    }
    let cancelled = false
    async function loadReviews() {
      setReviewsLoading(true)
      const { ok, data } = await apiFetch(
        `/api/reviews?targetType=activity&targetId=${activity._id}`
      )
      if (!cancelled) {
        setReviews(ok ? data?.items || [] : [])
        setReviewsLoading(false)
      }
    }
    loadReviews()
    return () => {
      cancelled = true
    }
  }, [activity?._id])

  useEffect(() => {
    if (!activity?._id) {
      setSimilar([])
      return undefined
    }
    let cancelled = false
    async function loadSimilar() {
      const budget = Math.max(15000, Number(activity.price || 0) * 4 || 25000)
      const params = new URLSearchParams({
        budget: String(budget),
        destination: activity.destination || '',
        category: activity.category || '',
        days: '3',
      })
      const { ok, data } = await apiFetch(
        `/api/activities/recommend?${params}`,
        { token }
      )
      if (cancelled || !ok) return
      const items = (data?.items || [])
        .filter(
          (a) =>
            String(a._id || a.id) !== String(activity._id) &&
            String(a.id || a.slug) !== String(activity.id || activity.slug)
        )
        .slice(0, 4)
      setSimilar(items)
    }
    loadSimilar()
    return () => {
      cancelled = true
    }
  }, [
    activity?._id,
    activity?.price,
    activity?.destination,
    activity?.category,
    activity?.id,
    activity?.slug,
    token,
  ])

  useEffect(() => {
    if (
      !activity?._id ||
      !isAuthenticated ||
      user?.role !== 'tourist' ||
      !token
    ) {
      setWishlisted(false)
      return undefined
    }
    let cancelled = false
    async function loadWishlistState() {
      const { ok, data } = await apiFetch('/api/wishlist', { token })
      if (cancelled || !ok) return
      const items = data?.items || []
      setWishlisted(
        items.some(
          (item) =>
            item.itemType === 'activity' &&
            String(item.itemId) === String(activity._id)
        )
      )
    }
    loadWishlistState()
    return () => {
      cancelled = true
    }
  }, [activity?._id, isAuthenticated, user?.role, token])

  useEffect(() => {
    const toLat = Number(activity?.latitude)
    const toLng = Number(activity?.longitude)
    const fromLat = Number(userLat)
    const fromLng = Number(userLng)
    if (
      !Number.isFinite(toLat) ||
      !Number.isFinite(toLng) ||
      !Number.isFinite(fromLat) ||
      !Number.isFinite(fromLng)
    ) {
      setTravelEta(null)
      return undefined
    }
    let cancelled = false
    async function loadEta() {
      setTravelLoading(true)
      try {
        const eta = await estimateTravelTime({
          fromLat,
          fromLng,
          toLat,
          toLng,
        })
        if (!cancelled) setTravelEta(eta)
      } catch {
        if (!cancelled) setTravelEta(null)
      } finally {
        if (!cancelled) setTravelLoading(false)
      }
    }
    loadEta()
    return () => {
      cancelled = true
    }
  }, [activity?.latitude, activity?.longitude, userLat, userLng])

  const ratingAvg = useMemo(() => {
    if (!reviews.length) return Number(activity?.rating) || 0
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0)
    return sum / reviews.length
  }, [reviews, activity?.rating])

  const shareActivity = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({
          title: activity?.name || 'Activity',
          text: activity?.description || '',
          url,
        })
        return
      }
      await navigator.clipboard.writeText(url)
      toast.success('Link copied to clipboard')
    } catch (err) {
      if (err?.name === 'AbortError') return
      try {
        await navigator.clipboard.writeText(url)
        toast.success('Link copied to clipboard')
      } catch {
        toast.error('Could not share this page')
      }
    }
  }

  const startChat = async () => {
    if (!isAuthenticated) {
      toast.info('Log in to message this activity provider')
      navigate('/login')
      return
    }
    if (user?.role !== 'tourist') {
      toast.info('Chat from a tourist account')
      return
    }
    if (!activity?._id || chatBusy) return

    setChatBusy(true)
    const { ok, data } = await apiFetch('/api/chat/conversations', {
      method: 'POST',
      token,
      body: { activityId: activity._id },
    })
    setChatBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not start chat')
      return
    }
    const conversationId = data?.conversation?._id || data?.conversation?.id
    navigate(
      conversationId
        ? `/tourist/chat?conversation=${encodeURIComponent(conversationId)}`
        : '/tourist/chat'
    )
  }

  const toggleWishlist = async () => {
    if (wishlistBusy) return
    if (!isAuthenticated) {
      toast.info('Log in to save items')
      navigate('/login')
      return
    }
    if (user?.role !== 'tourist') {
      toast.info('Wishlist is for tourist accounts')
      return
    }
    if (!activity?._id) return

    setWishlistBusy(true)
    try {
      if (wishlisted) {
        const { ok, data } = await apiFetch(`/api/wishlist/${activity._id}`, {
          method: 'DELETE',
          token,
        })
        if (!ok) throw new Error(data?.message || 'Could not remove')
        setWishlisted(false)
        toast.success('Removed from wishlist')
      } else {
        const res = await addToWishlist({
          token,
          itemType: 'activity',
          itemId: activity._id,
          isAuthenticated,
          role: user?.role,
        })
        if (!res.ok) {
          toast.info(res.message)
          return
        }
        setWishlisted(true)
        toast.success(res.message)
      }
    } catch (err) {
      toast.error(err.message || 'Could not update wishlist')
    } finally {
      setWishlistBusy(false)
    }
  }

  const submitReview = async (e) => {
    e.preventDefault()
    if (!activity?._id) return
    if (!isAuthenticated || user?.role !== 'tourist') {
      toast.info('Log in as a tourist to leave a review')
      return
    }
    setSubmittingReview(true)
    const { ok, data } = await apiFetch('/api/reviews', {
      method: 'POST',
      token,
      body: {
        targetType: 'activity',
        targetId: activity._id,
        rating: Number(reviewRating),
        comment: reviewComment.trim(),
      },
    })
    setSubmittingReview(false)
    if (!ok) {
      toast.error(data?.message || 'Could not submit review')
      return
    }
    toast.success('Review submitted')
    setReviewComment('')
    setReviewRating('5')
    const refreshed = await apiFetch(
      `/api/reviews?targetType=activity&targetId=${activity._id}`
    )
    if (refreshed.ok) setReviews(refreshed.data?.items || [])
  }

  if (loading) {
  return (
      <div className="min-h-screen bg-[#faf8f5]">
      <Navbar />
          <div className="animate-pulse">
          <Container wide className="py-8">
            <div className="h-8 w-40 rounded bg-[#ece7df]" />
            <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
              <div className="h-[200px] rounded-2xl bg-[#ece7df] sm:h-[240px]" />
              <div className="h-64 rounded-2xl bg-[#ece7df]" />
            </div>
            </Container>
          </div>
      </div>
    )
  }

  if (error || !activity) {
    return (
      <div className="min-h-screen bg-[#faf8f5]">
        <Navbar />
        <Container wide className="py-20 text-center">
          <p className="text-[1.5rem] font-bold text-[#1a1f16]">
            Activity not found
          </p>
          <p className="mt-2 text-[14px] text-[#6b6560]">{error}</p>
          <Button to="/activities" className="mt-6 bg-[#2f6b4f] hover:bg-[#265a42]">
              Back to Activities
            </Button>
          </Container>
      </div>
    )
  }

  const hasCoords =
    Number.isFinite(Number(activity?.latitude)) &&
    Number.isFinite(Number(activity?.longitude))

  const mapQuery = encodeURIComponent(
    activity.location || `${activity.name}, ${activity.destination || 'Nepal'}`
  )
  const mapSrc = hasCoords
    ? `https://maps.google.com/maps?q=${activity.latitude},${activity.longitude}&z=14&output=embed`
    : `https://maps.google.com/maps?q=${mapQuery}&z=13&output=embed`

  return (
    <div className="min-h-screen bg-[#faf8f5] pb-24 lg:pb-0">
      <Navbar />

      <main>
        {/* Top bar — editorial, not a dark hero overlay */}
        <div className="border-b border-[#e5e0d4] bg-white">
              <Container
                wide
            className="flex items-center justify-between gap-3 !px-[50px] py-3"
          >
            <Link
              to="/activities"
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#6b6560] transition hover:text-[#2f6b4f]"
            >
              <ArrowLeft className="h-4 w-4" />
                  Activities
                </Link>
              </Container>
            </div>

        <Container wide className="!px-[50px] py-7 sm:py-10">
          {/* Title block above media — different from hotel/guide overlays */}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#1a1f16] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-white">
                {activity.category}
              </span>
              {activity.isPopular ? (
                <span className="rounded-md bg-[#fff3df] px-2.5 py-1 text-[11px] font-bold text-[#9a6b1f]">
                  Popular
                </span>
              ) : null}
              {activity.verified ? (
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#2f6b4f]">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  Verified
                </span>
              ) : null}
            </div>
            <div className="mt-3">
              <h1 className="text-[1.85rem] font-bold leading-tight tracking-tight text-[#1a1f16] sm:text-[2.35rem]">
                {activity.name}
              </h1>
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-[#6b6560]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <MapPin className="h-3.5 w-3.5 text-[#2f6b4f]" />
                {activity.location}
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#1a1f16]">
                <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#f5a623]" />
                {reviews.length > 0
                  ? `${ratingAvg.toFixed(1)} · ${reviews.length} reviews`
                  : Number(activity.rating)
                    ? `${Number(activity.rating).toFixed(1)} · ${activity.reviewCount || 0} reviews`
                    : 'No reviews yet'}
              </span>
            </p>
          </div>

          {/* 3 equal cols: Not included bottom aligns with Book button */}
          <div className="mt-7 grid grid-cols-1 gap-3 lg:grid-cols-3 lg:grid-rows-[auto_auto_auto] lg:gap-x-4 lg:gap-y-2">
            {/* Image */}
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#ece7df] lg:col-start-1 lg:row-start-1">
              {activity.image ? (
              <img
                src={activity.image}
                alt={activity.name}
                className="h-full w-full object-cover"
              />
              ) : null}
              <span className="absolute left-2 top-2 rounded-md bg-white/95 px-2 py-1 text-[11px] font-bold text-[#1a1f16] shadow-sm ring-1 ring-black/5">
                NPR {Number(activity.price || 0).toLocaleString()}
                <span className="ml-1 font-semibold text-[#6b6560]">
                  / person
                </span>
                  </span>
              <div className="absolute right-2 top-2 flex items-center gap-1.5">
                {showWishlist ? (
                  <button
                    type="button"
                    onClick={toggleWishlist}
                    disabled={wishlistBusy}
                    aria-label={wishlisted ? 'Remove from wishlist' : 'Save'}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#6b6560] shadow-sm ring-1 ring-black/5 transition hover:text-[#2f6b4f] disabled:opacity-70"
                  >
                    <Heart
                      className={`h-4 w-4 ${
                        wishlisted ? 'fill-red-500 text-red-500' : ''
                      }`}
                      strokeWidth={1.75}
                    />
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={shareActivity}
                  aria-label="Share"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 text-[#6b6560] shadow-sm ring-1 ring-black/5 transition hover:text-[#2f6b4f]"
                >
                  <Share2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Book — bottom of this row = bottom of Not included */}
            <div className="grid grid-cols-2 gap-2 lg:col-start-1 lg:row-start-2">
              <button
                type="button"
                onClick={() => setBookingOpen(true)}
                className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-[#2f6b4f] text-[13px] font-semibold text-white transition hover:bg-[#265a42]"
              >
                Book activity
              </button>
              <button
                type="button"
                onClick={startChat}
                disabled={chatBusy}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-[#2f6b4f] bg-white text-[13px] font-semibold text-[#2f6b4f] transition hover:bg-[#edf5f0] disabled:opacity-60"
              >
                <MessageCircle className="h-4 w-4" />
                {chatBusy ? 'Opening…' : 'Chat'}
              </button>
            </div>

            {/* Facts — one line spanning full width up to map */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:col-span-3 lg:col-start-1 lg:row-start-3">
              {[
                {
                  label: 'Duration',
                  value: activity.duration,
                  icon: Clock,
                },
                {
                  label: 'Difficulty',
                  value: activity.difficulty,
                  icon: Mountain,
                },
                {
                  label: 'Destination',
                  value: activity.destination,
                  icon: MapPin,
                },
                {
                  label: 'Group size',
                  value: `Max ${activity.maxParticipants || 20}`,
                  icon: Users,
                },
              ].map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="min-w-0 rounded-lg border border-[#e5e0d4] bg-white px-3 py-2.5"
                >
                  <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#6b6560]">
                    <Icon className="h-3 w-3 shrink-0 text-[#2f6b4f]" />
                    <span className="truncate">{label}</span>
                  </p>
                  <p className="mt-1 truncate text-[13px] font-semibold text-[#1a1f16]">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            {/* Middle: equal-height panels — content sized to fill each box */}
            <div className="flex h-full min-h-0 min-w-0 flex-col gap-2.5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
              <section className="flex min-h-0 flex-1 flex-col rounded-xl border border-[#d9cfc0] bg-[#efe9dc] px-3.5 py-3">
                <h2 className="shrink-0 text-[13px] font-bold uppercase tracking-[0.06em] text-[#6b5344]">
                  What you&apos;ll do
                </h2>
                {activity.highlights?.length ? (
                  <ul className="mt-2 flex min-h-0 flex-1 flex-col justify-evenly gap-1.5">
                          {activity.highlights.map((item) => (
                      <li
                              key={item}
                        className="flex items-start gap-2 text-[13px] leading-snug text-[#1a1f16]"
                            >
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2f6b4f]" />
                              {item}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 flex-1 text-[13px] leading-relaxed text-[#6b6560]">
                    Highlights will be shared by the host after booking.
                  </p>
                )}
              </section>

              <section className="flex min-h-0 flex-1 flex-col rounded-xl border border-[#b9d9c2] bg-[#e8f5ec] px-3.5 py-3">
                <h3 className="shrink-0 text-[13px] font-bold uppercase tracking-[0.06em] text-[#2f6b4f]">
                  Included
                </h3>
                <ul className="mt-2 flex min-h-0 flex-1 flex-col justify-evenly gap-1.5">
                          {(activity.includes || []).map((item) => (
                            <li
                              key={item}
                      className="flex items-start gap-2 text-[13px] leading-snug text-[#1a1f16]"
                            >
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2f6b4f]" />
                              {item}
                            </li>
                          ))}
                        </ul>
              </section>

              <section className="flex min-h-0 flex-1 flex-col rounded-xl border border-[#e0bcbc] bg-[#f8eaea] px-3.5 py-3">
                <h3 className="shrink-0 text-[13px] font-bold uppercase tracking-[0.06em] text-[#9b2c2c]">
                  Not included
                </h3>
                <ul className="mt-2 flex min-h-0 flex-1 flex-col justify-evenly gap-1.5">
                          {(activity.excludes || []).map((item) => (
                            <li
                              key={item}
                      className="flex items-start gap-2 text-[13px] leading-snug text-[#6b6560]"
                            >
                      <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#c45c5c]" />
                              {item}
                            </li>
                          ))}
                        </ul>
              </section>
                  </div>

            {/* Right: map only — bottom aligns with Book button */}
            <aside className="flex h-full min-h-0 min-w-0 flex-col lg:col-start-3 lg:row-span-2 lg:row-start-1">
              <div className="flex h-full min-h-[220px] flex-col overflow-hidden rounded-xl border border-[#e5e0d4] bg-white">
                <div
                  className="relative min-h-0 flex-1 bg-[#ece7df]"
                  onMouseLeave={() => setMapActive(false)}
                >
                  {hasCoords ? (
                    <TripMap
                      markers={[
                        {
                          id: activity._id,
                          lat: activity.latitude,
                          lng: activity.longitude,
                          label: activity.name,
                        },
                      ]}
                      zoom={13}
                      className={`h-full w-full ${mapActive ? 'pointer-events-auto' : 'pointer-events-none'}`}
                    />
                  ) : (
                    <iframe
                      title={`${activity.name} map`}
                      src={mapSrc}
                      className={`h-full w-full border-0 ${mapActive ? 'pointer-events-auto' : 'pointer-events-none'}`}
                      loading="lazy"
                      tabIndex={mapActive ? 0 : -1}
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  )}
                  {!mapActive ? (
                    <button
                      type="button"
                      onClick={() => setMapActive(true)}
                      className="absolute inset-0 flex items-end justify-center bg-[#1a1f16]/15 px-3 pb-3"
                      aria-label="Click to interact with map"
                    >
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-[#1a1f16] ring-1 ring-black/5">
                        <MapPin className="h-3.5 w-3.5 text-[#2f6b4f]" />
                        Explore map
                      </span>
                    </button>
                  ) : null}
                </div>
                <div className="shrink-0 border-t border-[#e5e0d4] px-2.5 py-2.5">
                  <div className="flex items-start gap-1.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-[#1a1f16]">
                        {streetAddress || placeName || 'Current location'}
                      </p>
                      <p className="text-[10px] font-medium uppercase tracking-wide text-[#6b6560]">
                        You
                      </p>
                    </div>
                    <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#2f6b4f]" />
                    <div className="min-w-0 flex-1 text-right">
                      <p className="truncate text-[11px] font-semibold text-[#1a1f16]">
                        {activity.location || activity.destination || activity.name}
                      </p>
                      <p className="text-[10px] font-medium uppercase tracking-wide text-[#6b6560]">
                        Activity
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#6b6560]">
                    {travelLoading ? (
                      <span>Calculating route…</span>
                    ) : travelEta ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-[#1a1f16]">
                        <Clock className="h-3 w-3 text-[#2f6b4f]" />
                        ~{formatDuration(travelEta.durationSeconds)}
                        <span className="font-medium text-[#6b6560]">·</span>
                        {formatDistanceKm(travelEta.distanceMeters)}
                      </span>
                    ) : hasCoords &&
                      Number.isFinite(Number(userLat)) &&
                      Number.isFinite(Number(userLng)) ? (
                      <span>Route unavailable</span>
                    ) : hasCoords ? (
                      <button
                        type="button"
                        onClick={() => {
                          toggleOrEnable().catch(() => {
                            toast.info('Allow location to see travel time')
                          })
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-[#2f6b4f] hover:underline"
                      >
                        <Navigation className="h-3 w-3" />
                        {locationStatus === 'loading'
                          ? 'Getting location…'
                          : 'Use current location'}
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-[#2f6b4f]" />
                        {activity.location}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </aside>
          </div>

          {/* Reviews (left) + More like this (right) */}
          <div className="mt-6 grid grid-cols-1 gap-6 border-t border-[#e5e0d4] pt-6 md:grid-cols-2 md:gap-8">
            <section className="min-w-0">
              <div className="mb-3 flex items-end justify-between gap-3">
                <h2 className="text-[1.05rem] font-bold tracking-tight text-[#1a1f16]">
                  Traveler reviews
                </h2>
                <p className="text-[12px] font-semibold text-[#6b6560]">
                  {reviews.length
                    ? `${ratingAvg.toFixed(1)} avg`
                    : 'Be the first'}
                </p>
              </div>
              {reviewsLoading ? (
                <p className="text-[13px] text-[#6b6560]">Loading reviews…</p>
              ) : reviews.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#e5e0d4] bg-white px-3.5 py-3.5 text-[13px] text-[#6b6560]">
                  No reviews yet for this activity.
                </p>
              ) : (
                <ul className="space-y-2">
                  {reviews.slice(0, 4).map((review) => (
                    <li
                      key={review._id || review.id}
                      className="rounded-xl border border-[#e5e0d4] bg-white px-3.5 py-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-[13px] font-semibold text-[#1a1f16]">
                          {review.userName ||
                            review.user?.name ||
                            review.authorName ||
                            'Traveler'}
                        </p>
                        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1a1f16]">
                          <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#f5a623]" />
                          {Number(review.rating || 0).toFixed(1)}
                        </span>
                      </div>
                      {review.comment || review.text ? (
                        <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[#6b6560]">
                          {review.comment || review.text}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}

              {isAuthenticated && user?.role === 'tourist' ? (
                <form
                  onSubmit={submitReview}
                  className="mt-3 rounded-xl border border-[#e5e0d4] bg-white p-3.5"
                >
                  <p className="text-[12px] font-bold text-[#1a1f16]">
                    Leave a review
                  </p>
                  <label className="mt-2 inline-flex items-center gap-2 text-[11px] font-semibold text-[#6b6560]">
                    Rating
                    <select
                      value={reviewRating}
                      onChange={(e) => setReviewRating(e.target.value)}
                      className="h-8 rounded-lg border border-[#e5e0d4] bg-white px-2 text-[12px] text-[#1a1f16] outline-none focus:border-[#2f6b4f]"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <textarea
                    rows={2}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="How was the experience?"
                    className="mt-2 w-full resize-none rounded-lg border border-[#e5e0d4] px-3 py-2 text-[12px] outline-none transition placeholder:text-[#6b6560] focus:border-[#2f6b4f]"
                  />
                  <Button
                    type="submit"
                    className="mt-2 h-9 bg-[#2f6b4f] text-[13px] hover:bg-[#265a42]"
                    disabled={submittingReview}
                  >
                    {submittingReview ? 'Submitting…' : 'Submit review'}
                  </Button>
                </form>
              ) : null}
            </section>

            <section className="min-w-0">
              <FrequentlyVisitingAi
                type="activity"
                current={activity}
                token={token}
                seedPrefs={{
                  destination: activity.destination || '',
                  category: activity.category || '',
                  budget: Math.max(
                    15000,
                    Number(activity.price || 0) * 4 || 25000
                  ),
                }}
              />
              <div className="mb-3 flex items-end justify-between gap-3">
                <h2 className="text-[1.05rem] font-bold tracking-tight text-[#1a1f16]">
                  More like this
                </h2>
                <Link
                  to="/activities"
                  className="text-[12px] font-semibold text-[#2f6b4f]"
                >
                  See all
                </Link>
              </div>
              {similar.length ? (
                <div className="flex flex-col gap-2">
                  {similar.map((a) => (
                    <SimilarActivityCard key={a._id || a.id} activity={a} />
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-[#e5e0d4] bg-white px-3.5 py-3.5 text-[13px] text-[#6b6560]">
                  No similar activities right now.
                </p>
              )}
            </section>
          </div>
        </Container>
      </main>

      {/* Mobile sticky book bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e5e0d4] bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-lg items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-[#6b6560]">
              From
            </p>
            <p className="truncate text-[16px] font-bold text-[#1a1f16]">
              NPR {Number(activity.price || 0).toLocaleString()}
              <span className="text-[12px] font-medium text-[#6b6560]">
                {' '}
                / person
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBookingOpen(true)}
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-[#2f6b4f] px-5 text-[13px] font-semibold text-white transition hover:bg-[#265a42]"
          >
            Book
          </button>
        </div>
      </div>

      <ActivityBookingModal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        activity={activity}
      />
    </div>
  )
}
