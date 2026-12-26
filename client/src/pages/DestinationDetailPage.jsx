import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Banknote,
  Clock,
  Languages,
  Mountain,
  CloudSun,
  Star,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import Button from '../components/ui/Button'
import DestinationDetailHero, {
  MediaTile,
} from '../components/destinations/DestinationDetailHero'
import DestinationDetailSidebar, {
  SeasonGrid,
  WhyVisitList,
} from '../components/destinations/DestinationDetailSidebar'
import { apiFetch, resolveApiUrl } from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { useUserLocation } from '../context/LocationContext'
import { useToast } from '../context/ToastContext'
import { addToWishlist, canUseWishlist } from '../utils/wishlist'
import FrequentlyVisitingAi from '../components/recommendations/FrequentlyVisitingAi'
import AvatarImage from '../components/ui/AvatarImage'
import { resolveMediaUrl } from '../utils/mediaUrl'

function Section({ id, title, action, children }) {
  return (
    <section id={id} className="scroll-mt-28 border-t border-line pt-10 first:border-t-0 first:pt-0">
      <div className="mb-5 flex items-end justify-between gap-3">
        <h2 className="gd-h3 text-ink">{title}</h2>
        {action || null}
      </div>
      {children}
    </section>
  )
}

function parseSuggestedDays(value) {
  const match = String(value || '').match(/(\d+)/)
  const n = match ? Number(match[1]) : NaN
  return Number.isFinite(n) && n > 0 ? Math.min(21, n) : null
}

function currentMonthName() {
  return new Date().toLocaleString('en-US', { month: 'long' })
}

export default function DestinationDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { token, isAuthenticated, user } = useAuth()
  const showWishlist = canUseWishlist(user?.role)
  const {
    activeLocation,
    enableAlways,
    loading: locationLoading,
    lat: userLat,
    lng: userLng,
  } = useUserLocation()
  const toast = useToast()
  const [place, setPlace] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeImage, setActiveImage] = useState('')
  const [galleryIndex, setGalleryIndex] = useState(0)
  const [weather, setWeather] = useState(null)
  const [reviews, setReviews] = useState([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [reviewRating, setReviewRating] = useState('5')
  const [reviewComment, setReviewComment] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)
  const [creatingItinerary, setCreatingItinerary] = useState(false)
  const [wishlisted, setWishlisted] = useState(false)
  const [wishlistBusy, setWishlistBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(resolveApiUrl(`/api/destinations/${slug}`), {
          cache: 'no-store',
        })
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Not found')
        if (!cancelled) {
          setPlace(data)
          window.scrollTo(0, 0)
        }
      } catch (err) {
        if (!cancelled) {
          setPlace(null)
          setError(err.message || 'Failed to load destination')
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
    if (!place?.name && (place?.latitude == null || place?.longitude == null)) {
      setWeather(null)
      return undefined
    }
    let cancelled = false
    async function loadWeather() {
      const params = new URLSearchParams()
      if (place.latitude != null && place.longitude != null) {
        params.set('lat', String(place.latitude))
        params.set('lng', String(place.longitude))
      }
      if (place.name) params.set('place', place.name)
      const { ok, data } = await apiFetch(`/api/weather?${params}`)
      if (!cancelled && ok) setWeather(data)
    }
    loadWeather()
    return () => {
      cancelled = true
    }
  }, [place?.latitude, place?.longitude, place?.name])

  useEffect(() => {
    if (!place?._id) {
      setReviews([])
      return undefined
    }
    let cancelled = false
    async function loadReviews() {
      setReviewsLoading(true)
      const { ok, data } = await apiFetch(
        `/api/reviews?targetType=destination&targetId=${place._id}`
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
  }, [place?._id])

  const gallery = useMemo(() => {
    const raw =
      place?.gallery?.length > 0
        ? place.gallery
        : place?.image
          ? [place.image]
          : []
    return [...new Set(raw.map((src) => resolveMediaUrl(src)).filter(Boolean))]
  }, [place])

  useEffect(() => {
    if (!gallery.length) {
      setActiveImage('')
      setGalleryIndex(0)
      return
    }
    setGalleryIndex(0)
    setActiveImage(gallery[0])
  }, [gallery])

  const cycle = (dir) => {
    if (gallery.length < 2) return
    setGalleryIndex((prev) => {
      const next = (prev + dir + gallery.length) % gallery.length
      setActiveImage(gallery[next])
      return next
    })
  }

  const selectImage = (src) => {
    const idx = gallery.indexOf(src)
    if (idx >= 0) setGalleryIndex(idx)
    setActiveImage(src)
  }

  const shareDestination = async () => {
    const url = window.location.href
    const title = place?.name || 'GhumDhim destination'
    const text = `Check out ${title} on GhumDhim`
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url })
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

  useEffect(() => {
    if (!place?._id || !isAuthenticated || user?.role !== 'tourist' || !token) {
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
          item.itemType === 'destination' &&
          String(item.itemId) === String(place._id)
      )
      setWishlisted(found)
    }
    loadWishlistState()
    return () => {
      cancelled = true
    }
  }, [place?._id, isAuthenticated, user?.role, token])

  const saveWishlist = async () => {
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
    if (!place?._id) return

    setWishlistBusy(true)
    try {
      if (wishlisted) {
        const { ok, data } = await apiFetch(`/api/wishlist/${place._id}`, {
          method: 'DELETE',
          token,
        })
        if (!ok) throw new Error(data?.message || 'Could not remove')
        setWishlisted(false)
        toast.success('Removed from wishlist')
      } else {
        const res = await addToWishlist({
          token,
          itemType: 'destination',
          itemId: place._id,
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

  const createItinerary = async () => {
    if (!place?._id) return
    if (!isAuthenticated) {
      toast.info('Log in as a tourist to create an itinerary')
      navigate('/login')
      return
    }
    if (user?.role !== 'tourist') {
      toast.info('Only tourist accounts can create itineraries')
      return
    }

    setCreatingItinerary(true)
    try {
      let from = String(activeLocation || '').trim()

      if (!from) {
        try {
          const placeInfo = await enableAlways()
          from = String(
            placeInfo?.streetAddress || placeInfo?.location || ''
          ).trim()
        } catch (err) {
          toast.info(
            err.message ||
              'Turn on location from the header pin, or allow location access'
          )
          return
        }
      }

      if (!from) {
        toast.info('Could not resolve your current location')
        return
      }

      const days = parseSuggestedDays(place.recommendedDays)
      const daily = Number(place.estimatedDailyBudget)
      if (!(daily > 0)) {
        toast.info('Daily budget is not available for this destination yet')
        return
      }
      if (!days) {
        toast.info('Choose your trip length on the planner')
        navigate('/plan')
        return
      }
      const budget = daily * days

      const { ok, data } = await apiFetch('/api/trips/generate', {
        method: 'POST',
        token,
        body: {
          title: `${place.name} trip — ${days} days`,
          startingLocation: from,
          budget,
          days,
          month: currentMonthName(),
          travellers: 1,
          interests: user?.interests || [],
          travelStyle: user?.travelStyle || 'balanced',
          destinationIds: [place._id],
        },
      })
      if (!ok) {
        throw new Error(data?.message || 'Could not create itinerary')
      }
      const trip = data?.trip || data
      const id = trip?.id || trip?._id
      toast.success(data?.message || 'Itinerary created')
      if (id) navigate(`/tourist/trips/${id}`)
      else navigate('/tourist/trips')
    } catch (err) {
      toast.error(err.message || 'Could not create itinerary')
    } finally {
      setCreatingItinerary(false)
    }
  }

  const submitDestinationReview = async (e) => {
    e.preventDefault()
    if (!isAuthenticated || user?.role !== 'tourist') {
      toast.info('Log in as a tourist to leave a review')
      return
    }
    if (!place?._id) return
    setSubmittingReview(true)
    const { ok, data } = await apiFetch('/api/reviews', {
      method: 'POST',
      token,
      body: {
        targetType: 'destination',
        targetId: place._id,
        rating: Number(reviewRating),
        comment: reviewComment.trim(),
      },
    })
    setSubmittingReview(false)
    if (!ok) {
      toast.error(data?.message || 'Could not submit review')
      return
    }
    toast.success(data?.message || 'Review submitted')
    setReviewComment('')
    setReviewRating('5')
    const refreshed = await apiFetch(
      `/api/reviews?targetType=destination&targetId=${place._id}`
    )
    if (refreshed.ok) setReviews(refreshed.data?.items || [])
  }

  const aboutText = useMemo(() => {
    if (!place) return ''
    const about = String(place.about || '').trim()
    const desc = String(place.description || '').trim()
    if (about && desc && about === desc) return about
    // Prefer long-form about; hero already shows tagline/short description
    return about || desc
  }, [place])

  const activities = useMemo(() => {
    const list = place?.related?.activities || []
    return list.map((a) => ({
      name: a.name,
      image: resolveMediaUrl(a.image),
      id: a.id,
      meta: a.price != null ? `NPR ${Number(a.price).toLocaleString()}` : a.category,
    }))
  }, [place])

  const placesToVisit = useMemo(() => {
    const activityNames = new Set(
      activities.map((a) => String(a.name || '').toLowerCase())
    )

    const normalize = (item) => {
      if (!item) return null
      if (typeof item === 'string') {
        const name = item.trim()
        if (!name) return null
        return {
          name,
          image: resolveMediaUrl(place?.image) || '',
          meta: undefined,
        }
      }
      const name = String(item.name || '').trim()
      if (!name) return null
      return {
        name,
        image: resolveMediaUrl(item.image || place?.image) || '',
        meta: item.description
          ? String(item.description).slice(0, 80)
          : item.meta,
        latitude: item.latitude,
        longitude: item.longitude,
      }
    }

    const fromAttractions = (place?.attractions || [])
      .map(normalize)
      .filter(Boolean)

    const fromHighlights = (place?.highlights || [])
      .map(normalize)
      .filter(Boolean)

    const source = fromAttractions.length > 0 ? fromAttractions : fromHighlights

    return source.filter(
      (h) => !activityNames.has(String(h.name || '').toLowerCase())
    )
  }, [place, activities])

  const hotels = place?.related?.hotels || []

  const facts = useMemo(() => {
    if (!place) return []
    return [
      place.recommendedDays
        ? {
            icon: Clock,
            label: 'Suggested stay',
            value: place.recommendedDays.replace(/\s*Recommended/i, ''),
          }
        : null,
      place.elevation
        ? { icon: Mountain, label: 'Elevation', value: place.elevation }
        : null,
      place.bestTime
        ? { icon: CloudSun, label: 'Best time', value: place.bestTime }
        : null,
      place.languages
        ? { icon: Languages, label: 'Languages', value: place.languages }
        : null,
      place.currency
        ? { icon: Banknote, label: 'Currency', value: place.currency }
        : null,
    ].filter(Boolean)
  }, [place])

  const ratingAvg = reviews.length
    ? reviews.reduce((s, r) => s + Number(r.rating || 0), 0) / reviews.length
    : Number(place?.reviewCount) > 0 ? Number(place?.rating || 0) : 0

  const navItems = [
    { id: 'about', label: 'About' },
    activities.length ? { id: 'experiences', label: 'Experiences' } : null,
    placesToVisit.length ? { id: 'places', label: 'Places' } : null,
    hotels.length ? { id: 'stay', label: 'Stay' } : null,
    { id: 'reviews', label: 'Reviews' },
  ].filter(Boolean)

  return (
    <div className="gd-stay-page flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        {loading ? (
          <div className="animate-pulse">
            <div className="h-[420px] bg-[#0f1a28]/10" />
            <Container wide className="py-10">
              <div className="h-40 rounded-2xl bg-panel" />
            </Container>
          </div>
        ) : error || !place ? (
          <Container wide className="py-20 text-center">
            <p className="gd-h3 text-ink">Destination not found</p>
            <p className="gd-body-sm mt-2 text-muted">{error}</p>
            <Button to="/destinations" className="mt-6">
              Back to Destinations
            </Button>
          </Container>
        ) : (
          <>
            <DestinationDetailHero
              place={place}
              gallery={gallery}
              activeImage={activeImage || gallery[galleryIndex] || gallery[0]}
              galleryIndex={galleryIndex}
              onSelectImage={selectImage}
              onPrev={() => cycle(-1)}
              onNext={() => cycle(1)}
              onWishlist={saveWishlist}
              showWishlist={showWishlist}
              wishlisted={wishlisted}
              onShare={shareDestination}
              rating={ratingAvg}
              reviewCount={reviews.length}
            />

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
              <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(300px,380px)]">
                <div className="min-w-0 space-y-0">
                  <Section id="about" title={`About ${place.name}`}>
                    {aboutText ? (
                      <p className="max-w-3xl text-[15px] leading-7 text-muted sm:text-[16px]">
                        {aboutText}
                      </p>
                    ) : null}

                    {facts.length ? (
                      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        {facts.map(({ icon: Icon, label, value }) => (
                          <div key={label} className="min-w-0">
                            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-brand-soft text-brand">
                              <Icon className="h-4 w-4" />
                            </div>
                            <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
                              {label}
                            </p>
                            <p className="mt-1 text-[13px] font-semibold leading-snug text-ink">
                              {value}
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {(place.tags?.length || place.popularFor?.length) ? (
                      <div className="mt-6 flex flex-wrap gap-2">
                        {[
                          ...new Set([
                            ...(place.tags || []),
                            ...(place.popularFor || []),
                          ]),
                        ].map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full bg-panel px-3 py-1 text-[12px] font-semibold text-ink ring-1 ring-line"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    {place.whyVisit?.length ? (
                      <div className="mt-8">
                        <h3 className="mb-3 text-[15px] font-semibold text-ink">
                          Why visit
                        </h3>
                        <WhyVisitList items={place.whyVisit} />
                      </div>
                    ) : null}

                    {place.seasons?.length ? (
                      <div className="mt-8">
                        <h3 className="mb-1 text-[15px] font-semibold text-ink">
                          Seasons
                        </h3>
                        <p className="mb-3 text-[12px] text-muted">
                          Typical temperatures from recent climate records for this location.
                        </p>
                        <SeasonGrid seasons={place.seasons} />
                      </div>
                    ) : null}
                  </Section>

                  {activities.length ? (
                    <Section
                      id="experiences"
                      title="Experiences"
                      action={
                        <Link
                          to={`/activities?destination=${encodeURIComponent(place.name)}`}
                          className="text-[13px] font-semibold text-brand"
                        >
                          View all
                        </Link>
                      }
                    >
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {activities.map((item) => (
                          <MediaTile
                            key={item.id || item.name}
                            item={item}
                            to={item.id ? `/activities/${item.id}` : undefined}
                          />
                        ))}
                      </div>
                    </Section>
                  ) : null}

                  {placesToVisit.length ? (
                    <Section id="places" title="Places to see">
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {placesToVisit.map((item) => {
                          const mapHref =
                            item.latitude != null && item.longitude != null
                              ? `https://maps.google.com/?q=${item.latitude},${item.longitude}`
                              : `https://maps.google.com/?q=${encodeURIComponent(
                                  `${item.name}, ${place.name}, Nepal`
                                )}`
                          return (
                            <a
                              key={item.name}
                              href={mapHref}
                              target="_blank"
                              rel="noreferrer"
                              className="block"
                            >
                              <MediaTile item={item} />
                            </a>
                          )
                        })}
                      </div>
                    </Section>
                  ) : null}

                  {hotels.length ? (
                    <Section
                      id="stay"
                      title="Where to stay"
                      action={
                        <Link
                          to={`/hotels?destination=${encodeURIComponent(place.name)}`}
                          className="text-[13px] font-semibold text-brand"
                        >
                          View all
                        </Link>
                      }
                    >
                      <div className="grid gap-4 sm:grid-cols-2">
                        {hotels.map((hotel) => (
                          <Link
                            key={hotel.id}
                            to={`/hotels/${hotel.id}`}
                            className="group overflow-hidden rounded-2xl bg-panel ring-1 ring-line transition hover:ring-brand/40"
                          >
                            <img
                              src={resolveMediaUrl(hotel.image)}
                              alt={hotel.name}
                              className="h-40 w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                            />
                            <div className="p-4">
                              <h3 className="text-[15px] font-semibold text-ink">
                                {hotel.name}
                              </h3>
                              <p className="mt-1 text-[12px] text-muted">
                                {hotel.location}
                              </p>
                              <p className="mt-2 text-[14px] font-bold text-brand">
                                NPR {hotel.pricePerNight?.toLocaleString()}
                                <span className="font-medium text-muted">
                                  {' '}
                                  / night
                                </span>
                              </p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </Section>
                  ) : null}

                  <Section id="reviews" title="Reviews">
                    <div className="gd-dest-reviews">
                      <div className="gd-dest-reviews-head">
                        <p>
                          {reviews.length
                            ? `${reviews.length} traveler review${reviews.length === 1 ? '' : 's'}`
                            : 'No reviews yet — be the first.'}
                        </p>
                        {reviews.length ? (
                          <span className="gd-dest-reviews-avg">
                            <Star className="h-4 w-4 fill-[#f5a623] text-[#f5a623]" />
                            {ratingAvg.toFixed(1)}
                          </span>
                        ) : null}
                      </div>

                      {reviewsLoading ? (
                        <p className="gd-dest-reviews-empty">Loading reviews…</p>
                      ) : reviews.length > 0 ? (
                        <ul className="gd-dest-reviews-list">
                          {reviews.map((r) => {
                            const reviewer =
                              r.tourist?.name || r.user?.name || 'Traveler'
                            return (
                              <li key={r._id || r.id} className="gd-dest-review">
                                <div className="gd-dest-review-top">
                                  <div className="gd-dest-review-who">
                                    <AvatarImage
                                      src={r.tourist?.avatar}
                                      name={reviewer}
                                      className="gd-dest-review-avatar"
                                    />
                                    <div>
                                      <p className="gd-dest-review-name">
                                        {reviewer}
                                      </p>
                                      {r.createdAt ? (
                                        <p className="gd-dest-review-date">
                                          {new Date(
                                            r.createdAt
                                          ).toLocaleDateString()}
                                        </p>
                                      ) : null}
                                    </div>
                                  </div>
                                  <span className="gd-dest-review-score">
                                    <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#f5a623]" />
                                    {Number(r.rating || 0).toFixed(1)}
                                  </span>
                                </div>
                                {r.comment ? (
                                  <p className="gd-dest-review-comment">
                                    {r.comment}
                                  </p>
                                ) : null}
                              </li>
                            )
                          })}
                        </ul>
                      ) : (
                        <p className="gd-dest-reviews-empty">
                          Be the first traveler to review {place.name}.
                        </p>
                      )}

                      {isAuthenticated && user?.role === 'tourist' ? (
                        <form
                          onSubmit={submitDestinationReview}
                          className="gd-dest-review-form"
                        >
                          <h3>Write a review</h3>
                          <label>
                            <span>Rating</span>
                            <select
                              value={reviewRating}
                              onChange={(e) => setReviewRating(e.target.value)}
                            >
                              {[5, 4, 3, 2, 1].map((n) => (
                                <option key={n} value={n}>
                                  {n} star{n === 1 ? '' : 's'}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            <span>Comment</span>
                            <textarea
                              rows={4}
                              value={reviewComment}
                              onChange={(e) => setReviewComment(e.target.value)}
                              placeholder={`How was ${place.name}?`}
                            />
                          </label>
                          <Button type="submit" disabled={submittingReview}>
                            {submittingReview ? 'Submitting…' : 'Submit review'}
                          </Button>
                        </form>
                      ) : (
                        <p className="gd-dest-reviews-note">
                          {isAuthenticated
                            ? 'Only tourist accounts can leave destination reviews.'
                            : 'Log in as a tourist to leave a review.'}
                        </p>
                      )}
                    </div>
                  </Section>

                  <FrequentlyVisitingAi
                    type="destination"
                    current={place}
                    token={token}
                    seedPrefs={{
                      budget: Number(place.estimatedDailyBudget) > 0
                        ? Number(place.estimatedDailyBudget)
                        : undefined,
                      days: parseSuggestedDays(place.recommendedDays) || undefined,
                      month: currentMonthName(),
                      travelStyle: user?.travelStyle || 'balanced',
                      interests: user?.interests || [],
                      startingLocation: user?.location || '',
                    }}
                  />
                </div>

                <div className="lg:sticky lg:top-[calc(var(--gd-nav-h,4rem)+3.25rem)] lg:self-start">
                  <DestinationDetailSidebar
                    place={place}
                    weather={weather}
                    userLocation={activeLocation}
                    userLat={userLat}
                    userLng={userLng}
                    onCreateItinerary={createItinerary}
                    creating={creatingItinerary || locationLoading}
                  />
                </div>
              </div>
            </Container>
          </>
        )}
      </main>
    </div>
  )
}
