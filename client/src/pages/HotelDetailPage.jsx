import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BedDouble,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  ImageOff,
  MapPin,
  Maximize2,
  MessageCircle,
  Share2,
  Star,
  Users,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import Button from '../components/ui/Button'
import HotelDetailRail, {
  AmenityList,
  HotelSimilarCard,
} from '../components/hotels/HotelDetailRail'
import BookingRequestModal from '../components/bookings/BookingRequestModal'
import RoomPhotoViewer from '../components/hotels/RoomPhotoViewer'
import { apiFetch, resolveApiUrl } from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { addToWishlist, canUseWishlist } from '../utils/wishlist'
import OfferPrice, {
  OfferExpiry,
  OfferFlag,
  OfferSavings,
} from '../components/hotels/OfferPrice'
import FrequentlyVisitingAi from '../components/recommendations/FrequentlyVisitingAi'

function roomLabel(room) {
  const name = String(room?.name || '').trim()
  return name || String(room?.type || '').trim() || 'Room'
}

/** The type chip only adds value when the room name doesn't already say it. */
function roomTypeChip(room) {
  const type = String(room?.type || '').trim()
  if (!type) return ''
  const name = String(room?.name || '').toLowerCase()
  return name.includes(type.toLowerCase()) ? '' : type
}

/**
 * Keeps every room the same shape with or without a photo, and opens the
 * viewer when there is something to look at.
 */
function RoomMedia({ images = [], alt, onOpen, children }) {
  const [broken, setBroken] = useState(false)
  const photo = images[0]
  const showImage = Boolean(photo) && !broken

  if (!showImage) {
    return (
      <div className="gd-room-media">
        <span className="gd-room-media-empty">
          <ImageOff className="h-5 w-5" />
          No photo yet
        </span>
        {children}
      </div>
    )
  }

  return (
    <button
      type="button"
      className="gd-room-media is-clickable"
      onClick={onOpen}
      aria-label={`View photos of ${alt}`}
    >
      <img src={photo} alt={alt} loading="lazy" onError={() => setBroken(true)} />
      <span className="gd-room-media-zoom">
        <Maximize2 className="h-3.5 w-3.5" />
        {images.length > 1 ? `${images.length} photos` : 'View photo'}
      </span>
      {children}
    </button>
  )
}

function Section({ id, title, action, children }) {
  return (
    <section
      id={id}
      className="scroll-mt-28 border-t border-line pt-10 first:border-t-0 first:pt-0"
    >
      <div className="mb-5 flex items-end justify-between gap-3">
        <h2 className="gd-h3 text-ink">{title}</h2>
        {action || null}
      </div>
      {children}
    </section>
  )
}

export default function HotelDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { token, isAuthenticated, user } = useAuth()
  const toast = useToast()

  const [hotel, setHotel] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [galleryIndex, setGalleryIndex] = useState(0)
  const [weather, setWeather] = useState(null)
  const [reviews, setReviews] = useState([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [reviewRating, setReviewRating] = useState('5')
  const [reviewComment, setReviewComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [similar, setSimilar] = useState([])
  const [wishlisted, setWishlisted] = useState(false)
  const [wishlistBusy, setWishlistBusy] = useState(false)
  const [chatBusy, setChatBusy] = useState(false)
  const [bookingOpen, setBookingOpen] = useState(false)
  const [bookingRoomId, setBookingRoomId] = useState('')
  const [photoRoom, setPhotoRoom] = useState(null)
  const showWishlist = canUseWishlist(user?.role)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(resolveApiUrl(`/api/hotels/${slug}`))
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Not found')
        if (!cancelled) {
          setHotel(data)
          setGalleryIndex(0)
          window.scrollTo(0, 0)
        }
      } catch (err) {
        if (!cancelled) {
          setHotel(null)
          setError(err.message || 'Failed to load hotel')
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

  const gallery = useMemo(() => {
    const raw =
      hotel?.gallery?.length > 0
        ? hotel.gallery
        : hotel?.image
          ? [hotel.image]
          : []
    return [...new Set(raw.filter(Boolean))]
  }, [hotel])

  useEffect(() => {
    if (
      (hotel?.latitude == null || hotel?.longitude == null) &&
      !hotel?.location &&
      !hotel?.destination
    ) {
      setWeather(null)
      return undefined
    }
    let cancelled = false
    async function loadWeather() {
      const params = new URLSearchParams()
      if (hotel.latitude != null && hotel.longitude != null) {
        params.set('lat', String(hotel.latitude))
        params.set('lng', String(hotel.longitude))
      }
      params.set('place', hotel.destination || hotel.location || hotel.name || '')
      const { ok, data } = await apiFetch(`/api/weather?${params}`)
      if (!cancelled && ok) setWeather(data)
    }
    loadWeather()
    return () => {
      cancelled = true
    }
  }, [hotel?.latitude, hotel?.longitude, hotel?.location, hotel?.destination, hotel?.name])

  useEffect(() => {
    if (!hotel?._id) {
      setReviews([])
      return undefined
    }
    let cancelled = false
    async function loadReviews() {
      setReviewsLoading(true)
      const { ok, data } = await apiFetch(
        `/api/reviews?targetType=hotel&targetId=${hotel._id}`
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
  }, [hotel?._id])

  useEffect(() => {
    if (!hotel?.destination) {
      setSimilar([])
      return undefined
    }
    let cancelled = false
    async function loadSimilar() {
      const style = user?.travelStyle || 'balanced'
      const month = new Date().toLocaleString('en-US', { month: 'long' })
      const params = new URLSearchParams({
        destination: hotel.destination,
        month,
        travelStyle: style,
      })
      const { ok, data } = await apiFetch(
        `/api/hotels/recommend?${params}`,
        { token }
      )
      if (cancelled || !ok) return
      const items = (data?.items || [])
        .filter(
          (h) =>
            String(h._id || h.id) !== String(hotel._id) &&
            String(h.id || h.slug) !== String(hotel.slug || hotel.id)
        )
        .slice(0, 4)
      setSimilar(items)
    }
    loadSimilar()
    return () => {
      cancelled = true
    }
  }, [hotel?._id, hotel?.destination, hotel?.pricePerNight, hotel?.slug, hotel?.id, token, user?.travelStyle])

  useEffect(() => {
    if (!hotel?._id || !isAuthenticated || user?.role !== 'tourist' || !token) {
      setWishlisted(false)
      return undefined
    }
    let cancelled = false
    async function loadWishlistState() {
      const { ok, data } = await apiFetch('/api/wishlist', { token })
      if (cancelled || !ok) return
      const items = data?.items || []
      const found = items.some(
        (item) =>
          item.itemType === 'hotel' &&
          String(item.itemId) === String(hotel._id)
      )
      setWishlisted(found)
    }
    loadWishlistState()
    return () => {
      cancelled = true
    }
  }, [hotel?._id, isAuthenticated, user?.role, token])

  const cycle = (dir) => {
    if (gallery.length < 2) return
    setGalleryIndex((prev) => (prev + dir + gallery.length) % gallery.length)
  }

  const shareHotel = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({
          title: hotel?.name || 'Hotel',
          text: hotel?.description || hotel?.about || '',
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
    if (!hotel?._id) return

    setWishlistBusy(true)
    try {
      if (wishlisted) {
        const { ok, data } = await apiFetch(`/api/wishlist/${hotel._id}`, {
          method: 'DELETE',
          token,
        })
        if (!ok) throw new Error(data?.message || 'Could not remove')
        setWishlisted(false)
        toast.success('Removed from wishlist')
      } else {
        const res = await addToWishlist({
          token,
          itemType: 'hotel',
          itemId: hotel._id,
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

  const startChat = async () => {
    if (!hotel?._id) return
    setChatBusy(true)
    const { ok, data } = await apiFetch('/api/chat/conversations', {
      method: 'POST',
      token,
      body: { hotelId: hotel._id },
    })
    setChatBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not start chat')
      return
    }
    toast.success('Conversation ready')
    const conversationId = data?.conversation?._id || data?.conversation?.id
    navigate(
      conversationId
        ? `/tourist/chat?conversation=${encodeURIComponent(conversationId)}`
        : '/tourist/chat'
    )
  }

  const submitReview = async (e) => {
    e.preventDefault()
    if (!isAuthenticated || user?.role !== 'tourist') {
      toast.info('Log in as a tourist to leave a review')
      return
    }
    if (!hotel?._id) return
    setSubmittingReview(true)
    const { ok, data } = await apiFetch('/api/reviews', {
      method: 'POST',
      token,
      body: {
        targetType: 'hotel',
        targetId: hotel._id,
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
      `/api/reviews?targetType=hotel&targetId=${hotel._id}`
    )
    if (refreshed.ok) setReviews(refreshed.data?.items || [])
  }

  const ratingAvg = reviews.length
    ? reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length
    : 0

  const aboutText = useMemo(() => {
    const about = String(hotel?.about || '').trim()
    const desc = String(hotel?.description || '').trim()
    if (about && desc && about === desc) return about
    return about || desc
  }, [hotel?.about, hotel?.description])

  const amenities = useMemo(() => {
    const list = (hotel?.amenities || []).map((a) => String(a).trim()).filter(Boolean)
    return [...new Set(list)]
  }, [hotel?.amenities])

  const highlights = useMemo(() => {
    const amenitySet = new Set(amenities.map((a) => a.toLowerCase()))
    const list = (hotel?.highlights || [])
      .map((h) => String(h).trim())
      .filter(Boolean)
    return [...new Set(list)].filter((h) => !amenitySet.has(h.toLowerCase()))
  }, [hotel?.highlights, amenities])

  const nearby = useMemo(() => {
    const seen = new Set()
    return (hotel?.nearby || []).filter((item) => {
      const key = String(item?.name || '').trim().toLowerCase()
      if (!key || seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [hotel?.nearby])

  const rooms = useMemo(() => {
    const seen = new Set()
    return (hotel?.rooms || []).filter((room, i) => {
      const key = String(room?._id || room?.name || i)
        .trim()
        .toLowerCase()
      if (!key || seen.has(key)) return false
      seen.add(key)
      return true
    })
  }, [hotel?.rooms])

  const navItems = [
    { id: 'about', label: 'About' },
    amenities.length ? { id: 'amenities', label: 'Amenities' } : null,
    rooms.length ? { id: 'rooms', label: 'Rooms' } : null,
    highlights.length ? { id: 'highlights', label: 'Highlights' } : null,
    nearby.length ? { id: 'nearby', label: 'Nearby' } : null,
    similar.length ? { id: 'similar', label: 'Similar' } : null,
    { id: 'reviews', label: 'Reviews' },
  ].filter(Boolean)

  const activeImage = gallery[galleryIndex] || gallery[0]

  return (
    <div className="gd-stay-page flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        {loading ? (
          <div className="animate-pulse">
            <div className="h-[380px] bg-[#0f1a28]/10" />
            <Container wide className="py-10">
              <div className="h-40 rounded-2xl bg-panel" />
            </Container>
          </div>
        ) : error || !hotel ? (
          <Container wide className="py-20 text-center">
            <p className="gd-h3 text-ink">Hotel not found</p>
            <p className="gd-body-sm mt-2 text-muted">{error}</p>
            <Button to="/hotels" className="mt-6">
              Back to Hotels
            </Button>
          </Container>
        ) : (
          <>
            {/* Hero gallery */}
            <section className="relative isolate overflow-hidden bg-[#0f1a28]">
              <div className="relative h-[min(72vh,620px)] min-h-[480px] w-full sm:h-[min(62vh,560px)] sm:min-h-[400px]">
                {activeImage ? (
                  <img
                    key={activeImage}
                    src={activeImage}
                    alt={hotel.name}
                    className="absolute inset-0 h-full w-full object-cover object-center"
                  />
                ) : (
                  <div className="absolute inset-0 bg-[#1a2a38]" />
                )}
                <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(15,26,40,0.42)_0%,rgba(15,26,40,0.28)_40%,rgba(15,26,40,0.84)_100%)]" />

                <Container
                  wide
                  className="relative z-10 flex h-full flex-col justify-between py-6 sm:py-8"
                >
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      to="/hotels"
                      className="inline-flex items-center gap-2 text-[13px] font-semibold text-white/90 transition hover:text-white"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Hotels
                    </Link>
                    <div className="flex items-center gap-2">
                      {showWishlist ? (
                        <button
                          type="button"
                          onClick={toggleWishlist}
                          aria-label={
                            wishlisted
                              ? 'Remove from wishlist'
                              : 'Add to wishlist'
                          }
                          aria-pressed={wishlisted}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/12 text-white backdrop-blur transition hover:bg-white/20"
                        >
                          <Heart
                            className={`h-5 w-5 ${
                              wishlisted ? 'fill-red-500 text-red-500' : ''
                            }`}
                            strokeWidth={1.75}
                          />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={shareHotel}
                        aria-label="Share"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/12 text-white backdrop-blur transition hover:bg-white/20 sm:w-auto sm:gap-2 sm:px-3.5"
                      >
                        <Share2 className="h-4 w-4" />
                        <span className="hidden text-[13px] font-semibold sm:inline">
                          Share
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-5 pb-1 max-sm:px-11 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
                    <div className="min-w-0 max-w-3xl">
                      <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-white/75">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-brand" />
                          {hotel.location}
                        </span>
                        {hotel.verified ? (
                          <span className="inline-flex items-center gap-1 text-white/85">
                            <BadgeCheck className="h-4 w-4 text-brand" />
                            Verified
                          </span>
                        ) : null}
                      </p>
                      <h1 className="gd-h1 text-balance text-white">
                        {hotel.name}
                      </h1>
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white">
                          <Star className="h-4 w-4 fill-[#f5a623] text-[#f5a623]" />
                          {reviews.length > 0
                            ? `${ratingAvg.toFixed(1)} · ${reviews.length} review${reviews.length === 1 ? '' : 's'}`
                            : 'No reviews yet'}
                        </span>
                        {hotel.stars ? (
                          <span className="rounded-full bg-white/15 px-2.5 py-1 text-[12px] font-semibold text-white">
                            {hotel.stars}-star {hotel.propertyType || 'Hotel'}
                          </span>
                        ) : null}
                        {Number(hotel.effectivePrice || hotel.pricePerNight) > 0 ? (
                          <span className="rounded-full bg-white/15 px-2.5 py-1 text-[12px] font-semibold text-white">
                            NPR {Number(hotel.effectivePrice || hotel.pricePerNight).toLocaleString()} / night
                          </span>
                        ) : null}
                        {gallery.length > 1 ? (
                          <span className="text-[12px] font-medium text-white/60">
                            Photo {galleryIndex + 1} of {gallery.length}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="relative z-20 grid w-full shrink-0 grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:min-w-[220px] sm:flex-col lg:mb-1">
                      <button
                        type="button"
                        onClick={() => {
                          setBookingRoomId('')
                          setBookingOpen(true)
                        }}
                        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand px-5 text-[14px] font-semibold text-white transition hover:bg-brand-dark"
                      >
                        Book
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={startChat}
                        disabled={chatBusy}
                        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-logo-blue px-5 text-[14px] font-semibold text-white transition hover:bg-[#1976d2] disabled:opacity-70"
                      >
                        {chatBusy ? (
                          <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                        ) : (
                          <MessageCircle className="h-4 w-4" />
                        )}
                        Message
                      </button>
                    </div>
                  </div>
                </Container>

                {gallery.length > 1 ? (
                  <>
                    <button
                      type="button"
                      aria-label="Previous photo"
                      onClick={() => cycle(-1)}
                      className="absolute left-3 top-[28%] z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-panel text-ink shadow transition hover:bg-panel sm:left-6 sm:top-1/2"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next photo"
                      onClick={() => cycle(1)}
                      className="absolute right-3 top-[28%] z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-panel text-ink shadow transition hover:bg-panel sm:right-6 sm:top-1/2"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                ) : null}
              </div>

              {gallery.length > 1 ? (
                <div className="border-t border-white/10 bg-[#0f1a28]">
                  <Container wide className="py-3">
                    <div className="flex gap-2 overflow-x-auto">
                      {gallery.map((src, i) => (
                        <button
                          key={src + i}
                          type="button"
                          onClick={() => setGalleryIndex(i)}
                          className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg ring-2 transition ${
                            i === galleryIndex
                              ? 'ring-brand'
                              : 'ring-transparent opacity-70 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={src}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </Container>
                </div>
              ) : null}
            </section>

            <div className="gd-stay-subnav sticky top-[var(--gd-nav-h,64px)] z-20 border-b border-line/80 backdrop-blur">
              <Container wide>
                <nav className="flex gap-1 overflow-x-auto py-2">
                  {navItems.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className="shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-muted transition hover:bg-panel hover:text-ink"
                    >
                      {item.label}
                    </a>
                  ))}
                </nav>
              </Container>
            </div>

            <Container wide className="py-10 sm:py-12">
              <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)]">
                <div className="min-w-0">
                  <Section id="about" title="About">
                    {aboutText ? (
                      <p className="max-w-3xl text-[15px] leading-7 text-muted sm:text-[16px]">
                        {aboutText}
                      </p>
                    ) : (
                      <p className="text-[14px] text-muted">
                        No description available for this stay yet.
                      </p>
                    )}
                    {hotel.destination && !similar.length ? (
                      <Link
                        to={`/hotels?destination=${encodeURIComponent(hotel.destination)}`}
                        className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand"
                      >
                        More stays in {hotel.destination}
                        <ChevronRight className="h-4 w-4" />
                      </Link>
                    ) : null}
                  </Section>

                  {amenities.length ? (
                    <Section id="amenities" title="Amenities">
                      <AmenityList amenities={amenities} />
                    </Section>
                  ) : null}

                  {rooms.length ? (
                    <Section id="rooms" title="Rooms">
                      <div className="gd-rooms">
                        {rooms.map((room, i) => (
                          <article
                            className="gd-room"
                            key={room._id || room.name || i}
                          >
                            <RoomMedia
                              images={room.images || []}
                              alt={roomLabel(room)}
                              onOpen={() =>
                                setPhotoRoom({
                                  images: room.images || [],
                                  title: roomLabel(room),
                                })
                              }
                            >
                              {room.hasActiveOffer ? (
                                <OfferFlag
                                  discountPercentage={room.discountPercentage}
                                  className="gd-room-flag"
                                />
                              ) : null}
                            </RoomMedia>

                            <div className="gd-room-body">
                              <div className="gd-room-head">
                                <h3 className="gd-room-name">
                                  {roomLabel(room)}
                                </h3>
                                {roomTypeChip(room) ? (
                                  <span className="gd-room-type">
                                    {roomTypeChip(room)}
                                  </span>
                                ) : null}
                              </div>

                              <ul className="gd-room-facts">
                                {room.capacity != null ? (
                                  <li>
                                    <Users className="h-3.5 w-3.5" />
                                    Up to {room.capacity} guests
                                  </li>
                                ) : null}
                                {room.totalCount ? (
                                  <li>
                                    <BedDouble className="h-3.5 w-3.5" />
                                    {room.totalCount} rooms of this type
                                  </li>
                                ) : null}
                              </ul>

                              {room.amenities?.length ? (
                                <ul className="gd-room-tags">
                                  {room.amenities.slice(0, 4).map((item) => (
                                    <li key={item}>{item}</li>
                                  ))}
                                </ul>
                              ) : null}
                            </div>

                            <div className="gd-room-rate">
                              <OfferPrice
                                originalPrice={
                                  room.originalPrice ||
                                  room.listPricePerNight ||
                                  room.pricePerNight
                                }
                                effectivePrice={
                                  room.effectivePrice || room.pricePerNight
                                }
                                discountPercentage={room.discountPercentage}
                                hasActiveOffer={room.hasActiveOffer}
                                suffix="/ night"
                                layout="stack"
                                showBadge={false}
                              />
                              {room.hasActiveOffer ? (
                                <>
                                  <OfferSavings
                                    originalPrice={
                                      room.originalPrice ||
                                      room.listPricePerNight ||
                                      room.pricePerNight
                                    }
                                    effectivePrice={
                                      room.effectivePrice || room.pricePerNight
                                    }
                                  />
                                  <OfferExpiry
                                    offerTill={room.offerTill}
                                    variant="until"
                                  />
                                </>
                              ) : null}
                              <button
                                type="button"
                                className="gd-room-book"
                                onClick={() => {
                                  setBookingRoomId(room._id || '')
                                  setBookingOpen(true)
                                }}
                              >
                                Book this room
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    </Section>
                  ) : null}

                  {highlights.length ? (
                    <Section id="highlights" title="Highlights">
                      <ul className="space-y-2.5">
                        {highlights.map((item) => (
                          <li
                            key={item}
                            className="flex items-start gap-2.5 text-[14px] text-ink"
                          >
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </Section>
                  ) : null}

                  {nearby.length ? (
                    <Section id="nearby" title="What's nearby">
                      <ul className="space-y-3">
                        {nearby.map((item) => (
                          <li
                            key={item.name}
                            className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel px-3.5 py-3"
                          >
                            <span className="inline-flex items-center gap-2 text-[14px] font-medium text-ink">
                              <MapPin className="h-4 w-4 text-brand" />
                              {item.name}
                            </span>
                            {item.distance ? (
                              <span className="text-[13px] font-semibold text-muted">
                                {item.distance}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </Section>
                  ) : null}

                  {similar.length ? (
                    <Section
                      id="similar"
                      title="Recommended stays"
                      action={
                        <span className="text-[12px] font-medium text-muted">
                          Matched by your preferences
                        </span>
                      }
                    >
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {similar.map((h) => (
                          <HotelSimilarCard
                            key={h._id || h.id || h.slug}
                            hotel={h}
                          />
                        ))}
                      </div>
                    </Section>
                  ) : null}

                  <Section id="reviews" title="Reviews">
                    <p className="mb-5 text-[14px] text-muted">
                      {reviews.length
                        ? `${reviews.length} traveler review${reviews.length === 1 ? '' : 's'}`
                        : 'No reviews yet — be the first.'}
                    </p>
                    {reviewsLoading ? (
                      <p className="text-[14px] text-muted">Loading reviews…</p>
                    ) : reviews.length > 0 ? (
                      <ul className="space-y-4">
                        {reviews.map((r) => (
                          <li
                            key={r._id || `${r.user}-${r.createdAt}`}
                            className="rounded-2xl border border-line bg-panel p-4"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-[14px] font-semibold text-ink">
                                {r.user?.name || r.userName || 'Traveler'}
                              </p>
                              <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-ink">
                                <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#f5a623]" />
                                {Number(r.rating || 0).toFixed(1)}
                              </span>
                            </div>
                            {r.comment ? (
                              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                                {r.comment}
                              </p>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : null}

                    {isAuthenticated && user?.role === 'tourist' ? (
                      <form
                        onSubmit={submitReview}
                        className="mt-6 rounded-2xl border border-line bg-panel p-4"
                      >
                        <p className="text-[14px] font-semibold text-ink">
                          Write a review
                        </p>
                        <label className="mt-3 block">
                          <span className="gd-label text-ink">Rating</span>
                          <select
                            value={reviewRating}
                            onChange={(e) => setReviewRating(e.target.value)}
                            className="mt-1.5 h-10 w-full rounded-xl border border-line bg-panel px-3 text-[14px] text-ink outline-none focus:border-brand"
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={String(n)}>
                                {n} star{n === 1 ? '' : 's'}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="mt-3 block">
                          <span className="gd-label text-ink">Comment</span>
                          <textarea
                            value={reviewComment}
                            onChange={(e) => setReviewComment(e.target.value)}
                            rows={3}
                            required
                            className="mt-1.5 w-full rounded-xl border border-line bg-panel px-3 py-2 text-[14px] text-ink outline-none focus:border-brand"
                            placeholder="How was your stay?"
                          />
                        </label>
                        <Button
                          type="submit"
                          className="mt-4"
                          disabled={submittingReview}
                        >
                          {submittingReview ? 'Submitting…' : 'Submit review'}
                        </Button>
                      </form>
                    ) : (
                      <p className="mt-5 text-[13px] text-muted">
                        {isAuthenticated
                          ? 'Only tourist accounts can leave hotel reviews.'
                          : 'Log in as a tourist to leave a review.'}
                      </p>
                    )}
                  </Section>

                  <FrequentlyVisitingAi
                    type="hotel"
                    current={hotel}
                    token={token}
                    seedPrefs={{
                      destination: hotel.destination,
                      travelStyle: user?.travelStyle || '',
                    }}
                  />
                </div>

                <div className="lg:sticky lg:top-[calc(var(--gd-nav-h,4rem)+3.25rem)] lg:self-start">
                  <HotelDetailRail hotel={hotel} weather={weather} />
                </div>
              </div>
            </Container>

            <BookingRequestModal
              open={bookingOpen}
              onClose={() => setBookingOpen(false)}
              hotel={hotel}
              initialRoomId={bookingRoomId}
            />

            <RoomPhotoViewer
              open={Boolean(photoRoom)}
              images={photoRoom?.images || []}
              title={photoRoom?.title || ''}
              onClose={() => setPhotoRoom(null)}
            />
          </>
        )}
      </main>
    </div>
  )
}
