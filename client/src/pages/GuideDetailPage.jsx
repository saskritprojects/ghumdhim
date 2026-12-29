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
  GuideMapCard,
  GuideSimilarCard,
} from '../components/guides/GuideDetailRail'
import GuideBookingModal from '../components/bookings/GuideBookingModal'
import ReportListingButton from '../components/reports/ReportListingButton'
import { apiFetch, resolveApiUrl } from '../utils/api'
import AvatarImage from '../components/ui/AvatarImage'
import { ReviewCard, ReviewForm } from '../components/reviews/ReviewCard'
import { useAuth } from '../context/AuthContext'
import { useAuthPrompt } from '../context/AuthPromptContext'
import { useToast } from '../context/ToastContext'
import { addToWishlist, canUseWishlist } from '../utils/wishlist'
import FrequentlyVisitingAi from '../components/recommendations/FrequentlyVisitingAi'

function Section({ id, title, action, children }) {
  return (
    <section id={id} className="gd-gdet-section">
      <div className="gd-gdet-section-head">
        <h2 className="gd-gdet-section-title">{title}</h2>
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
  const { openAuthPrompt } = useAuthPrompt()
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
    if (
      (guide?.latitude == null || guide?.longitude == null) &&
      !guide?.location
    ) {
      setWeather(null)
      return undefined
    }
    let cancelled = false
    async function loadWeather() {
      const params = new URLSearchParams()
      if (guide.latitude != null && guide.longitude != null) {
        params.set('lat', String(guide.latitude))
        params.set('lng', String(guide.longitude))
      }
      params.set('place', guide.location || guide.name || '')
      const { ok, data } = await apiFetch(`/api/weather?${params}`)
      if (!cancelled && ok) setWeather(data)
    }
    loadWeather()
    return () => {
      cancelled = true
    }
  }, [guide?.latitude, guide?.longitude, guide?.location, guide?.name])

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
      const month = new Date().toLocaleString('en-US', { month: 'long' })
      const interests = guide.specialization
        ? [String(guide.specialization).toLowerCase()]
        : []
      const params = new URLSearchParams({
        month,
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
      openAuthPrompt({
        title: 'Log in to save guides',
        message: 'Sign in with your account to add this guide to your wishlist.',
      })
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
      openAuthPrompt({
        title: 'Log in to message this guide',
        message: 'Sign in with a tourist account to chat with this guide.',
      })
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
    if (!isAuthenticated) {
      openAuthPrompt({
        title: 'Log in to leave a review',
        message: 'Sign in with a tourist account to rate and review this guide.',
      })
      return
    }
    if (user?.role !== 'tourist') {
      toast.info('Only tourist accounts can leave reviews')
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
      <div className="gd-gdet">
        <Navbar />
        <div className="gd-gdet-skel">
          <Container wide className="gd-gdet-shell">
            <div className="gd-gdet-skel-back" />
            <div className="gd-gdet-skel-head">
              <div className="gd-gdet-skel-id" />
              <div className="gd-gdet-map-skel" />
            </div>
            <div className="gd-gdet-skel-body" />
          </Container>
        </div>
      </div>
    )
  }

  if (error || !guide) {
    return (
      <div className="gd-gdet">
        <Navbar />
        <Container wide className="gd-gdet-empty">
          <p className="gd-gdet-empty-title">Guide not found</p>
          <p className="gd-gdet-empty-text">{error}</p>
          <Button to="/guides" className="gd-gdet-empty-btn">
            Back to Guides
          </Button>
        </Container>
      </div>
    )
  }

  const bio = String(guide.bio || '').trim()

  return (
    <div className="gd-gdet">
      <Navbar />

      <main>
        <Container wide className="gd-gdet-shell">
          <div className="gd-gdet-top">
            <Link to="/guides" className="gd-gdet-back">
              <ArrowLeft className="h-4 w-4" />
              Guides
            </Link>
            <div className="gd-gdet-tools">
              {showWishlist ? (
                <button
                  type="button"
                  onClick={toggleWishlist}
                  disabled={wishlistBusy}
                  aria-label={wishlisted ? 'Remove from wishlist' : 'Save'}
                  className="gd-gdet-tool"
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
                className="gd-gdet-tool gd-gdet-tool-share"
              >
                <Share2 className="h-4 w-4" />
                <span className="gd-gdet-tool-share-label">Share</span>
              </button>
              <ReportListingButton
                type="guide"
                targetId={guide._id}
                targetName={guide.name}
                className="gd-gdet-tool"
                iconClassName="h-4 w-4"
              />
            </div>
          </div>

          <div className="gd-gdet-layout">
            <div className="gd-gdet-id">
              <div className="gd-gdet-id-row">
                <div className="gd-gdet-photo">
                  <AvatarImage
                    src={guide.image}
                    name={guide.name}
                    className="gd-gdet-photo-img"
                  />
                </div>
                <div className="gd-gdet-id-copy">
                  <h1 className="gd-gdet-name">{guide.name}</h1>
                  {guide.verified ? (
                    <p className="gd-gdet-meta">
                      <span className="gd-gdet-meta-item">
                        <BadgeCheck className="h-4 w-4" />
                        Verified
                      </span>
                    </p>
                  ) : null}
                  <p className="gd-gdet-title">{guide.title}</p>
                </div>
              </div>

              <div className="gd-gdet-stats">
                <span className="gd-gdet-stat">
                  <Star className="gd-gdet-star h-4 w-4" />
                  {reviews.length > 0
                    ? `${ratingAvg.toFixed(1)} · ${reviews.length} review${reviews.length === 1 ? '' : 's'}`
                    : Number(guide.reviewCount) > 0 && Number(guide.rating)
                      ? `${Number(guide.rating).toFixed(1)} · ${guide.reviewCount} reviews`
                      : 'No reviews yet'}
                </span>
                <span>
                  {Number(guide.dailyRate) > 0
                    ? `NPR ${Number(guide.dailyRate).toLocaleString()} / day`
                    : 'Rate not listed'}
                </span>
              </div>
            </div>

            <div className="gd-gdet-actions">
              <GuideMapCard guide={guide} weather={weather} />
              <button
                type="button"
                onClick={() => setBookingOpen(true)}
                className="gd-gdet-book"
              >
                Book
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={startChat}
                disabled={chatBusy}
                className="gd-gdet-msg"
              >
                {chatBusy ? (
                  <span className="gd-gdet-spin" />
                ) : (
                  <MessageCircle className="h-4 w-4" />
                )}
                Message
              </button>
              {guide.cancellationPolicy ? (
                <GuideDetailRail guide={guide} weather={weather} showMap={false} />
              ) : null}
            </div>

            <div className="gd-gdet-main">
              <div className="gd-gdet-subnav">
                <nav className="gd-gdet-nav">
                  {navItems.map((item) => (
                    <a key={item.id} href={`#${item.id}`} className="gd-gdet-nav-link">
                      {item.label}
                    </a>
                  ))}
                </nav>
              </div>
              <Section id="about" title="About">
                <p className="gd-gdet-about">
                  {bio || 'No description available for this guide yet.'}
                </p>

                <div className="gd-gdet-facts">
                  {Number(guide.experienceYears) > 0 ? (
                    <div className="gd-gdet-fact">
                      <span className="gd-gdet-fact-icon">
                        <Clock className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="gd-gdet-fact-kicker">Experience</p>
                        <p className="gd-gdet-fact-value">
                          {guide.experienceYears}+ years
                        </p>
                      </div>
                    </div>
                  ) : null}
                  <div className="gd-gdet-fact">
                    <span className="gd-gdet-fact-icon">
                      <Wallet className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="gd-gdet-fact-kicker">Daily rate</p>
                      <p className="gd-gdet-fact-value">
                        {Number(guide.dailyRate) > 0 ? (
                          <>
                            NPR {Number(guide.dailyRate).toLocaleString()}
                            <span className="gd-gdet-fact-unit"> / day</span>
                          </>
                        ) : (
                          'Rate not listed'
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="gd-gdet-fact">
                    <span className="gd-gdet-fact-icon">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <div className="gd-gdet-fact-copy">
                      <p className="gd-gdet-fact-kicker">Based in</p>
                      <p className="gd-gdet-fact-value">{guide.location}</p>
                    </div>
                  </div>
                  <div className="gd-gdet-fact">
                    <span className="gd-gdet-fact-icon">
                      <Globe className="h-4 w-4" />
                    </span>
                    <div className="gd-gdet-fact-copy">
                      <p className="gd-gdet-fact-kicker">Languages</p>
                      <p className="gd-gdet-fact-value">
                        {languages.length ? languages.join(', ') : '—'}
                      </p>
                    </div>
                  </div>
                </div>
              </Section>

              {languages.length || specialties.length ? (
                <Section id="skills" title="Skills & focus">
                  <div className="gd-gdet-skills">
                    {guide.specialization ? (
                      <span className="gd-gdet-skill gd-gdet-skill-brand">
                        {guide.specialization}
                      </span>
                    ) : null}
                    {languages.map((lang) => (
                      <span key={lang} className="gd-gdet-skill">
                        {lang}
                      </span>
                    ))}
                    {specialties
                      .filter((s) => s !== guide.specialization)
                      .map((s) => (
                        <span key={s} className="gd-gdet-skill">
                          {s}
                        </span>
                      ))}
                  </div>
                </Section>
              ) : null}

              <Section id="reviews" title="Reviews">
                <div className="gd-trev-section">
                  <div className="gd-trev-head">
                    <p className="gd-trev-count">
                      {reviews.length
                        ? `${reviews.length} traveler review${reviews.length === 1 ? '' : 's'}`
                        : 'No reviews yet — be the first.'}
                    </p>
                    {reviews.length ? (
                      <span className="gd-trev-avg">
                        <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#e69500]" />
                        {ratingAvg.toFixed(1)}
                      </span>
                    ) : null}
                  </div>

                  {reviewsLoading ? (
                    <p className="gd-trev-loading">Loading reviews…</p>
                  ) : reviews.length === 0 ? (
                    <p className="gd-trev-empty">
                      No reviews yet. Be the first to share your experience.
                    </p>
                  ) : (
                    <ul className="gd-trev-list">
                      {reviews.slice(0, 8).map((review) => (
                        <ReviewCard
                          key={review._id || review.id}
                          review={review}
                          linkToProfile={isAuthenticated}
                        />
                      ))}
                    </ul>
                  )}

                  {isAuthenticated && user?.role === 'tourist' ? (
                    <ReviewForm
                      rating={reviewRating}
                      onRatingChange={setReviewRating}
                      comment={reviewComment}
                      onCommentChange={setReviewComment}
                      onSubmit={submitReview}
                      submitting={submittingReview}
                      placeholder="How was your trip with this guide?"
                    />
                  ) : (
                    <p className="gd-trev-note">
                      {isAuthenticated
                        ? 'Only tourist accounts can leave guide reviews.'
                        : 'Log in as a tourist to leave a review.'}
                    </p>
                  )}
                </div>
              </Section>

              <FrequentlyVisitingAi
                type="guide"
                current={guide}
                token={token}
                seedPrefs={{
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
                    <Link to="/guides" className="gd-gdet-browse">
                      Browse all
                    </Link>
                  }
                >
                  <div className="gd-gdet-sim-grid">
                    {similar.map((g) => (
                      <GuideSimilarCard key={g._id || g.id} guide={g} />
                    ))}
                  </div>
                </Section>
              ) : null}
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
