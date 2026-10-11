import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Clock,
  Globe,
  Heart,
  MapPin,
  MessageCircle,
  Share2,
  Star,
  Wallet,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Container from '../components/ui/Container'
import Button from '../components/ui/Button'
import GuideDetailRail, {
  GuideSimilarCard,
} from '../components/guides/GuideDetailRail'
import GuideBookingModal from '../components/bookings/GuideBookingModal'
import { apiFetch, resolveApiUrl } from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { addToWishlist, canUseWishlist } from '../utils/wishlist'
import FrequentlyVisitingAi from '../components/recommendations/FrequentlyVisitingAi'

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

export default function GuideDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { token, isAuthenticated, user } = useAuth()
  const toast = useToast()
  const showWishlist = canUseWishlist(user?.role)

  const [guide, setGuide] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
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

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(resolveApiUrl(`/api/guides/${slug}`))
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Not found')
        if (!cancelled) {
          setGuide(data)
          window.scrollTo(0, 0)
        }
      } catch (err) {
        if (!cancelled) {
          setGuide(null)
          setError(err.message || 'Failed to load guide')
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
    if (guide?.latitude == null || guide?.longitude == null) {
      setWeather(null)
      return undefined
    }
    let cancelled = false
    async function loadWeather() {
      const { ok, data } = await apiFetch(
        `/api/weather?lat=${guide.latitude}&lng=${guide.longitude}`
      )
      if (!cancelled && ok) setWeather(data)
    }
    loadWeather()
    return () => {
      cancelled = true
    }
  }, [guide?.latitude, guide?.longitude])

  useEffect(() => {
    if (!guide?._id) {
      setReviews([])
      return undefined
    }
    let cancelled = false
    async function loadReviews() {
      setReviewsLoading(true)
      const { ok, data } = await apiFetch(
        `/api/reviews?targetType=guide&targetId=${guide._id}`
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
  }, [guide?._id])

  useEffect(() => {
    if (!guide?._id) {
      setSimilar([])
      return undefined
    }
    let cancelled = false
    async function loadSimilar() {
      const budget = Math.max(20000, Number(guide.dailyRate || 0) * 5 || 35000)
      const month = new Date().toLocaleString('en-US', { month: 'long' })
      const interests = guide.specialization
        ? [String(guide.specialization).toLowerCase()]
        : []
      const params = new URLSearchParams({
        budget: String(budget),
        month,
        days: '5',
        specialization: guide.specialization || '',
        interests: interests.join(','),
      })
      const { ok, data } = await apiFetch(`/api/guides/recommend?${params}`, {
        token,
      })
      if (cancelled || !ok) return
      const items = (data?.items || [])
        .filter(
          (g) =>
            String(g._id || g.id) !== String(guide._id) &&
            String(g.id || g.slug) !== String(guide.id || guide.slug)
        )
        .slice(0, 4)
      setSimilar(items)
    }
    loadSimilar()
    return () => {
      cancelled = true
    }
  }, [
    guide?._id,
    guide?.dailyRate,
    guide?.specialization,
    guide?.id,
    guide?.slug,
    token,
  ])

  useEffect(() => {
    if (!guide?._id || !isAuthenticated || user?.role !== 'tourist' || !token) {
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
          item.itemType === 'guide' &&
          String(item.itemId) === String(guide._id)
      )
      setWishlisted(found)
    }
    loadWishlistState()
    return () => {
      cancelled = true
    }
  }, [guide?._id, isAuthenticated, user?.role, token])

  const ratingAvg = useMemo(() => {
    if (!reviews.length) return Number(guide?.rating) || 0
    const sum = reviews.reduce((acc, r) => acc + (Number(r.rating) || 0), 0)
    return sum / reviews.length
  }, [reviews, guide?.rating])

  const languages = useMemo(
    () =>
      [...new Set((guide?.languages || []).map((l) => String(l).trim()).filter(Boolean))],
    [guide?.languages]
  )

  const specialties = useMemo(
    () =>
      [...new Set((guide?.specialties || []).map((s) => String(s).trim()).filter(Boolean))],
    [guide?.specialties]
  )

  const navItems = useMemo(() => {
    if (!guide) return []
    return [
      { id: 'about', label: 'About' },
      languages.length || specialties.length
        ? { id: 'skills', label: 'Skills' }
        : null,
      { id: 'reviews', label: 'Reviews' },
      similar.length ? { id: 'similar', label: 'Similar' } : null,
    ].filter(Boolean)
  }, [guide, languages.length, specialties.length, similar.length])

  const shareGuide = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({
          title: guide?.name || 'Guide',
          text: guide?.bio || guide?.title || '',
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
    if (!guide?._id) return

    setWishlistBusy(true)
    try {
      if (wishlisted) {
        const { ok, data } = await apiFetch(`/api/wishlist/${guide._id}`, {
          method: 'DELETE',
          token,
        })
        if (!ok) throw new Error(data?.message || 'Could not remove')
        setWishlisted(false)
        toast.success('Removed from wishlist')
      } else {
        const res = await addToWishlist({
          token,
          itemType: 'guide',
          itemId: guide._id,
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
    if (!guide?._id) return
    if (!isAuthenticated) {
      toast.info('Log in to message this guide')
      navigate('/login')
      return
    }
    if (user?.role !== 'tourist') {
      toast.info('Chat from a tourist account')
      return
    }
    setChatBusy(true)
    const { ok, data } = await apiFetch('/api/chat/conversations', {
      method: 'POST',
      token,
      body: { guideId: guide._id },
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
    if (!guide?._id) return
    if (!isAuthenticated || user?.role !== 'tourist') {
      toast.info('Log in as a tourist to leave a review')
      return
    }
    setSubmittingReview(true)
    const { ok, data } = await apiFetch('/api/reviews', {
      method: 'POST',
      token,
      body: {
        targetType: 'guide',
        targetId: guide._id,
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
      `/api/reviews?targetType=guide&targetId=${guide._id}`
    )
    if (refreshed.ok) setReviews(refreshed.data?.items || [])
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f6f3]">
        <Navbar />
        <div className="animate-pulse">
          <div className="h-[52vh] min-h-[320px] bg-[#dfe3dc]" />
          <Container wide className="py-10">
            <div className="h-8 w-48 rounded-lg bg-[#e8ebe6]" />
            <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="h-64 rounded-2xl bg-[#e8ebe6]" />
              <div className="h-52 rounded-2xl bg-[#e8ebe6]" />
            </div>
          </Container>
        </div>
      </div>
    )
  }

  if (error || !guide) {
    return (
      <div className="min-h-screen bg-[#f7f6f3]">
        <Navbar />
        <Container wide className="py-20 text-center">
          <p className="gd-h3 text-ink">Guide not found</p>
          <p className="mt-2 text-[14px] text-muted">{error}</p>
          <Button to="/guides" className="mt-6">
            Back to Guides
          </Button>
        </Container>
      </div>
    )
  }

  const bio =
    guide.bio ||
    `${guide.name} is a verified local guide specializing in ${String(
      guide.specialization || 'Nepal'
    ).toLowerCase()} experiences across Nepal.`

  return (
    <div className="min-h-screen bg-[#f7f6f3]">
      <Navbar />

      <main>
        {/* Hero */}
        <section className="relative">
          <div className="relative h-[min(58vh,560px)] min-h-[360px] overflow-hidden bg-[#0f1a28]">
            {guide.image ? (
              <img
                src={guide.image}
                alt=""
                className="absolute inset-0 h-full w-full object-cover object-top"
              />
            ) : null}
            <div className="absolute inset-0 bg-[#0f1a28]/55" />
            <div className="absolute inset-x-0 bottom-0 h-2/3 bg-[#0f1a28]/70" />

            <Container wide className="relative z-10 flex h-full flex-col justify-between py-5 sm:py-6">
              <div className="flex items-center justify-between gap-3">
                <Link
                  to="/guides"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-2 text-[13px] font-semibold text-white backdrop-blur transition hover:bg-white/20"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Guides
                </Link>
                <div className="flex items-center gap-2">
                  {showWishlist ? (
                    <button
                      type="button"
                      onClick={toggleWishlist}
                      disabled={wishlistBusy}
                      aria-label={wishlisted ? 'Remove from wishlist' : 'Save'}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/12 text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-70"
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
                    onClick={shareGuide}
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

              <div className="flex flex-col gap-5 pb-1 lg:flex-row lg:items-end lg:justify-between lg:gap-8">
                <div className="min-w-0 max-w-3xl">
                  <div className="mb-3 flex items-end gap-4">
                    <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl ring-2 ring-white/30 sm:h-24 sm:w-24">
                      {guide.image ? (
                        <img
                          src={guide.image}
                          alt={guide.name}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 pb-0.5">
                      <p className="mb-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-white/75">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-brand" />
                          {guide.location}
                        </span>
                        {guide.verified ? (
                          <span className="inline-flex items-center gap-1 text-white/85">
                            <BadgeCheck className="h-4 w-4 text-brand" />
                            Verified
                          </span>
                        ) : null}
                        {guide.isTopRated ? (
                          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                            Top rated
                          </span>
                        ) : null}
                      </p>
                      <h1 className="gd-h1 text-balance text-white">
                        {guide.name}
                      </h1>
                      <p className="mt-1 text-[14px] font-medium text-white/80">
                        {guide.title}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white">
                      <Star className="h-4 w-4 fill-[#f5a623] text-[#f5a623]" />
                      {reviews.length > 0
                        ? `${ratingAvg.toFixed(1)} · ${reviews.length} review${reviews.length === 1 ? '' : 's'}`
                        : Number(guide.rating)
                          ? `${Number(guide.rating).toFixed(1)} · ${guide.reviewCount || 0} reviews`
                          : 'No reviews yet'}
                    </span>
                    {guide.specialization ? (
                      <span className="rounded-full bg-white/15 px-2.5 py-1 text-[12px] font-semibold text-white">
                        {guide.specialization}
                      </span>
                    ) : null}
                    <span className="text-[12px] font-medium text-white/70">
                      NPR {Number(guide.dailyRate || 0).toLocaleString()} / day
                    </span>
                  </div>
                </div>

                <div className="relative z-20 flex w-full shrink-0 flex-col gap-2.5 sm:w-auto sm:min-w-[220px] lg:mb-1">
                  <button
                    type="button"
                    onClick={() => setBookingOpen(true)}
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
          </div>
        </section>

        {/* Sticky section nav */}
        <div className="sticky top-[var(--gd-nav-h,64px)] z-20 border-b border-line/80 bg-[#f7f6f3]/95 backdrop-blur">
          <Container wide>
            <nav className="flex gap-1 overflow-x-auto py-2.5">
              {navItems.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className="shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-semibold text-muted transition hover:bg-white hover:text-ink"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </Container>
        </div>

        <Container wide className="py-10 sm:py-12">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(280px,340px)] lg:gap-12">
            <div className="min-w-0">
              <Section id="about" title="About">
                <p className="max-w-3xl text-[15px] leading-7 text-muted sm:text-[16px]">
                  {bio}
                </p>

                <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  <div className="flex items-start gap-3 rounded-2xl border border-line bg-white p-3.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                      <Clock className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
                        Experience
                      </p>
                      <p className="mt-0.5 text-[14px] font-semibold text-ink">
                        {guide.experienceYears}+ years
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-2xl border border-line bg-white p-3.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                      <Wallet className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
                        Daily rate
                      </p>
                      <p className="mt-0.5 text-[14px] font-semibold text-ink">
                        NPR {Number(guide.dailyRate || 0).toLocaleString()}
                        <span className="font-medium text-muted"> / day</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-2xl border border-line bg-white p-3.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
                        Based in
                      </p>
                      <p className="mt-0.5 truncate text-[14px] font-semibold text-ink">
                        {guide.location}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 rounded-2xl border border-line bg-white p-3.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                      <Globe className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
                        Languages
                      </p>
                      <p className="mt-0.5 truncate text-[14px] font-semibold text-ink">
                        {languages.length ? languages.join(', ') : '—'}
                      </p>
                    </div>
                  </div>
                </div>
              </Section>

              {languages.length || specialties.length ? (
                <Section id="skills" title="Skills & focus">
                  <div className="flex flex-wrap gap-2">
                    {guide.specialization ? (
                      <span className="rounded-full border border-brand/30 bg-brand-soft px-3 py-1.5 text-[12px] font-semibold text-brand-dark">
                        {guide.specialization}
                      </span>
                    ) : null}
                    {languages.map((lang) => (
                      <span
                        key={lang}
                        className="rounded-full border border-line bg-white px-3 py-1.5 text-[12px] font-semibold text-ink"
                      >
                        {lang}
                      </span>
                    ))}
                    {specialties
                      .filter((s) => s !== guide.specialization)
                      .map((s) => (
                        <span
                          key={s}
                          className="rounded-full border border-line bg-white px-3 py-1.5 text-[12px] font-semibold text-ink"
                        >
                          {s}
                        </span>
                      ))}
                  </div>
                </Section>
              ) : null}

              <Section id="reviews" title="Reviews">
                {reviewsLoading ? (
                  <p className="text-[14px] text-muted">Loading reviews…</p>
                ) : reviews.length === 0 ? (
                  <p className="text-[14px] text-muted">
                    No reviews yet. Be the first to share your experience.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {reviews.slice(0, 8).map((review) => (
                      <li
                        key={review._id || review.id}
                        className="rounded-2xl border border-line bg-white p-4"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-[14px] font-semibold text-ink">
                            {review.userName ||
                              review.user?.name ||
                              review.authorName ||
                              'Traveler'}
                          </p>
                          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-ink">
                            <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#f5a623]" />
                            {Number(review.rating || 0).toFixed(1)}
                          </span>
                        </div>
                        {review.comment || review.text ? (
                          <p className="mt-2 text-[13px] leading-relaxed text-muted">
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
                    className="mt-5 rounded-2xl border border-line bg-white p-4"
                  >
                    <p className="text-[13px] font-bold text-ink">
                      Write a review
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      <label className="text-[12px] font-semibold text-muted">
                        Rating
                        <select
                          value={reviewRating}
                          onChange={(e) => setReviewRating(e.target.value)}
                          className="ml-2 h-9 rounded-lg border border-line bg-white px-2.5 text-[13px] text-ink outline-none focus:border-brand"
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="How was your trip with this guide?"
                      className="mt-3 w-full resize-none rounded-xl border border-line px-3 py-2.5 text-[13px] outline-none transition placeholder:text-muted focus:border-brand"
                    />
                    <Button
                      type="submit"
                      className="mt-3 h-10"
                      disabled={submittingReview}
                    >
                      {submittingReview ? 'Submitting…' : 'Submit review'}
                    </Button>
                  </form>
                ) : null}
              </Section>

              <FrequentlyVisitingAi
                type="guide"
                current={guide}
                token={token}
                seedPrefs={{
                  budget: Math.max(
                    20000,
                    Number(guide.dailyRate || 0) * 5 || 35000
                  ),
                  specialization: guide.specialization || '',
                  interests: guide.specialization
                    ? [String(guide.specialization).toLowerCase()]
                    : [],
                }}
              />

              {similar.length ? (
                <Section
                  id="similar"
                  title="Similar guides"
                  action={
                    <Link
                      to="/guides"
                      className="text-[13px] font-semibold text-brand"
                    >
                      Browse all
                    </Link>
                  }
                >
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
                    {similar.map((g) => (
                      <GuideSimilarCard key={g._id || g.id} guide={g} />
                    ))}
                  </div>
                </Section>
              ) : null}
            </div>

            <div className="lg:sticky lg:top-[calc(var(--gd-nav-h,4rem)+3.25rem)] lg:self-start">
              <GuideDetailRail guide={guide} weather={weather} />
            </div>
          </div>
        </Container>
      </main>

      <GuideBookingModal
        open={bookingOpen}
        onClose={() => setBookingOpen(false)}
        guide={guide}
      />
    </div>
  )
}
