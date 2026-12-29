import { PaymentWindowNotice } from '../components/bookings/PaymentDeadline'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  BedDouble,
  Check,
  Clock,
  Heart,
  MapPin,
  MessageCircle,
  Mountain,
  Share2,
  Star,
  UserRound,
  X,
} from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import Container from '../components/ui/Container'
import { useAuth } from '../context/AuthContext'
import { useAuthPrompt } from '../context/AuthPromptContext'
import { useToast } from '../context/ToastContext'
import { addToWishlist, canUseWishlist } from '../utils/wishlist'
import { apiFetch, resolveApiUrl } from '../utils/api'
import { hasPublicRating, publicRatingLabel, reviewCountOf } from '../utils/ratings'

function defaultStartDate() {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  return d.toISOString().slice(0, 10)
}

export default function PackageDetailPage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { isAuthenticated, token, user } = useAuth()
  const { openAuthPrompt } = useAuthPrompt()
  const toast = useToast()
  const showWishlist = canUseWishlist(user?.role)
  const [pkg, setPkg] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeDay, setActiveDay] = useState(0)
  const [bookForm, setBookForm] = useState({
    startDate: defaultStartDate(),
    guests: 2,
    notes: '',
  })
  const [booking, setBooking] = useState(false)
  const [chatBusy, setChatBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setError('')
      try {
        const res = await fetch(resolveApiUrl(`/api/packages/${slug}`))
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Not found')
        if (!cancelled) {
          setPkg(data)
          setActiveDay(0)
          window.scrollTo(0, 0)
        }
      } catch (err) {
        if (!cancelled) {
          setPkg(null)
          setError(err.message || 'Failed to load package')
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

  const saveWishlist = async () => {
    const res = await addToWishlist({
      token,
      itemType: 'package',
      itemId: pkg?._id || pkg?.id,
      isAuthenticated,
      role: user?.role,
    })
    if (res.ok) toast.success(res.message)
    else toast.info(res.message)
  }

  const sharePackage = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title: pkg?.name, url })
        return
      }
      await navigator.clipboard.writeText(url)
      toast.success('Link copied')
    } catch {
      toast.info('Could not share')
    }
  }

  const startChat = async () => {
    if (!isAuthenticated) {
      openAuthPrompt({
        title: 'Log in to message provider',
        message: 'Sign in with a tourist account to chat with this package provider.',
      })
      return
    }
    if (user?.role !== 'tourist') {
      toast.info('Chat from a tourist account')
      return
    }
    if (!pkg?._id || chatBusy) return

    setChatBusy(true)
    const { ok, data } = await apiFetch('/api/chat/conversations', {
      method: 'POST',
      token,
      body: { packageId: pkg._id },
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

  const requestBooking = async (e) => {
    e.preventDefault()
    if (!isAuthenticated) {
      openAuthPrompt({
        title: 'Log in to book this package',
        message: 'Sign in with a tourist account to submit your package booking request.',
      })
      return
    }
    if (user?.role !== 'tourist') {
      toast.info('Booking is available on tourist accounts')
      return
    }
    const packageId = pkg?._id
    if (!packageId) {
      toast.error('This package cannot be booked (missing id)')
      return
    }

    setBooking(true)
    try {
      const params = new URLSearchParams()
      if (bookForm.startDate) params.set('startDate', bookForm.startDate)
      params.set('travellers', String(Number(bookForm.guests) || 1))
      const qs = `?${params.toString()}`
      const avail = await apiFetch(`/api/packages/${packageId}/availability${qs}`, {
        token,
      })
      if (!avail.ok || avail.data?.available === false) {
        toast.error(avail.data?.message || 'Package is not available')
        return
      }

      const { ok, data, status } = await apiFetch('/api/bookings', {
        method: 'POST',
        token,
        body: {
          type: 'package',
          packageId,
          startDate: bookForm.startDate,
          travellers: Number(bookForm.guests) || 1,
          notes: bookForm.notes,
        },
      })
      if (!ok) {
        throw new Error(
          data?.message ||
            (status === 404
              ? 'Booking API is not available yet'
              : 'Could not submit booking')
        )
      }
      toast.success(data?.message || 'Booking request submitted')
    } catch (err) {
      toast.error(err.message || 'Booking failed')
    } finally {
      setBooking(false)
    }
  }

  const itinerary = pkg?.itinerary || []
  const day = itinerary[activeDay] || itinerary[0]

  return (
    <div className="gd-package-detail">
      <Navbar />
      <main>
        {loading ? (
          <div className="animate-pulse">
            <div className="gd-package-detail-skel-hero" />
            <div className="gd-package-detail-skel-bar" />
          </div>
        ) : error || !pkg ? (
          <div className="gd-package-detail-empty">
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '1.6rem' }}>
              Package not found
            </h1>
            <p className="mt-2 text-[14px] text-[var(--gd-package-detail-muted)]">{error}</p>
            <Link to="/packages" className="gd-package-detail-login">
              Back to packages
            </Link>
          </div>
        ) : (
          <>
            <div className="gd-package-detail-mast">
              <Container wide>
                <div className="gd-package-detail-mast-inner">
                  <nav>
                    <Link to="/">Home</Link>
                    <span className="mx-2 opacity-40">/</span>
                    <Link to="/packages">Packages</Link>
                    <span className="mx-2 opacity-40">/</span>
                    <span>{pkg.name}</span>
                  </nav>
                  <span>Itinerary folio</span>
                </div>
              </Container>
            </div>

            <section className="gd-package-detail-cover">
              <div className="gd-package-detail-still">
                <img src={pkg.image} alt={pkg.name} />
                <div className="gd-package-detail-tools">
                  {showWishlist ? (
                    <button
                      type="button"
                      className="gd-package-detail-icon"
                      aria-label="Save package"
                      onClick={saveWishlist}
                    >
                      <Heart className="h-4 w-4" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="gd-package-detail-icon"
                    aria-label="Share package"
                    onClick={sharePackage}
                  >
                    <Share2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="gd-package-detail-title">
                <p className="gd-package-detail-kicker">
                  {pkg.badge || pkg.tripType} · {pkg.destination}
                </p>
                <h1>{pkg.name}</h1>
                <p className="gd-package-detail-title-lead">{pkg.description}</p>
                <p className="gd-package-detail-price">
                  NPR {Number(pkg.price || 0).toLocaleString()}
                  <small>per person</small>
                </p>
              </div>
            </section>

            <div className="gd-package-detail-specs">
              <div className="gd-package-detail-spec">
                <span>
                  <MapPin className="mr-1 inline h-3 w-3" />
                  Location
                </span>
                <strong>{pkg.location}</strong>
              </div>
              <div className="gd-package-detail-spec">
                <span>
                  <Clock className="mr-1 inline h-3 w-3" />
                  Duration
                </span>
                <strong>{pkg.durationLabel}</strong>
              </div>
              <div className="gd-package-detail-spec">
                <span>
                  <Mountain className="mr-1 inline h-3 w-3" />
                  Difficulty
                </span>
                <strong>{pkg.difficulty}</strong>
              </div>
              {Number(pkg.maxTravellers) > 0 ? (
                <div className="gd-package-detail-spec">
                  <span>
                    <UserRound className="mr-1 inline h-3 w-3" />
                    Capacity
                  </span>
                  <strong>Max {pkg.maxTravellers} travellers</strong>
                </div>
              ) : null}
              <div className="gd-package-detail-spec">
                <span>
                  <Star className="mr-1 inline h-3 w-3" />
                  Rating
                </span>
                <strong>
                  {hasPublicRating(pkg)
                    ? `${publicRatingLabel(pkg)} (${reviewCountOf(pkg)})`
                    : 'No reviews yet'}
                </strong>
              </div>
            </div>

            <section className="gd-package-detail-body">
              <Container wide>
                {pkg.includedAccommodation || pkg.includedGuide ? (
                  <div className="gd-package-detail-stayguide">
                    {pkg.includedAccommodation ? (
                      <article className="gd-package-detail-stayguide-card">
                        <span className="gd-package-detail-stayguide-icon" aria-hidden="true">
                          <BedDouble className="h-4 w-4" />
                        </span>
                        <div>
                          <h2>Stay</h2>
                          <p>{pkg.includedAccommodation}</p>
                        </div>
                      </article>
                    ) : null}
                    {pkg.includedGuide ? (
                      <article className="gd-package-detail-stayguide-card">
                        <span className="gd-package-detail-stayguide-icon" aria-hidden="true">
                          <UserRound className="h-4 w-4" />
                        </span>
                        <div>
                          <h2>Guide</h2>
                          <p>{pkg.includedGuide}</p>
                        </div>
                      </article>
                    ) : null}
                  </div>
                ) : null}

                {itinerary.length > 0 ? (
                  <>
                    <div className="gd-package-detail-days-head">
                      <h2>Run of show</h2>
                      <p>{itinerary.length} days on the folio</p>
                    </div>
                    <div className="gd-package-detail-rail" role="tablist">
                      {itinerary.map((item, i) => (
                        <button
                          key={item.day}
                          type="button"
                          role="tab"
                          aria-selected={i === activeDay}
                          className={`gd-package-detail-day-tab ${
                            i === activeDay ? 'is-on' : ''
                          }`}
                          onClick={() => setActiveDay(i)}
                        >
                          <b>Day {item.day}</b>
                          <span>{item.title}</span>
                        </button>
                      ))}
                    </div>
                    {day ? (
                      <div className="gd-package-detail-day-stage">
                        <b>Day {day.day}</b>
                        <h3>{day.title}</h3>
                        <p>{day.summary}</p>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <div className="gd-package-detail-empty-itin">
                    <p>Day-by-day itinerary has not been published for this package yet.</p>
                  </div>
                )}

                <div className="gd-package-detail-ledger">
                  <div>
                    <h2>Packed in</h2>
                    {(pkg.inclusions || []).length ? (
                      <ul>
                        {(pkg.inclusions || []).map((item) => (
                          <li key={item}>
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--gd-package-detail-accent)]" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="gd-package-detail-note">
                        Inclusions will be confirmed by the provider.
                      </p>
                    )}
                  </div>
                  <div>
                    <h2>Left out</h2>
                    {(pkg.exclusions || []).length ? (
                      <ul>
                        {(pkg.exclusions || []).map((item) => (
                          <li key={item}>
                            <X className="mt-0.5 h-4 w-4 shrink-0 text-[var(--gd-package-detail-mark)]" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="gd-package-detail-note">
                        Exclusions will be confirmed by the provider.
                      </p>
                    )}
                  </div>
                </div>

                <div className="gd-package-detail-dock">
                  <div>
                    <h2>Hold a departure</h2>
                    <p>
                      NPR {Number(pkg.price || 0).toLocaleString()} per person ·
                      track requests in{' '}
                      <Link
                        to="/tourist/bookings"
                        className="font-bold underline"
                      >
                        My Bookings
                      </Link>
                    </p>
                    {!isAuthenticated ? (
                      <Link
                        to={`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`}
                        className="gd-package-detail-login"
                      >
                        Log in to book
                      </Link>
                    ) : user?.role !== 'tourist' ? (
                      <p className="mt-3 text-[13px]">
                        Booking is available on tourist accounts.
                      </p>
                    ) : null}
                  </div>

                  {isAuthenticated && user?.role === 'tourist' ? (
                    <form onSubmit={requestBooking}>
                      <label>
                        Start date
                        <input
                          type="date"
                          required
                          value={bookForm.startDate}
                          onChange={(e) =>
                            setBookForm((p) => ({
                              ...p,
                              startDate: e.target.value,
                            }))
                          }
                        />
                      </label>
                      <label>
                        Travellers
                        <input
                          type="number"
                          min="1"
                          max={
                            Number(pkg.maxTravellers) > 0
                              ? Number(pkg.maxTravellers)
                              : 40
                          }
                          value={bookForm.guests}
                          onChange={(e) =>
                            setBookForm((p) => ({
                              ...p,
                              guests: e.target.value,
                            }))
                          }
                        />
                        {Number(pkg.maxTravellers) > 0 ? (
                          <small className="gd-package-detail-capacity-note">
                            This package allows up to {pkg.maxTravellers} travellers.
                          </small>
                        ) : null}
                      </label>
                      <label>
                        Notes
                        <textarea
                          rows={1}
                          value={bookForm.notes}
                          onChange={(e) =>
                            setBookForm((p) => ({
                              ...p,
                              notes: e.target.value,
                            }))
                          }
                          placeholder="Optional"
                        />
                      </label>
                      <button
                        type="submit"
                        className="gd-package-detail-book"
                        disabled={booking || !pkg._id}
                      >
                        {booking ? 'Sending…' : 'Request booking'}
                      </button>
                      <button
                        type="button"
                        onClick={startChat}
                        disabled={chatBusy || !pkg._id}
                        className="gd-package-detail-chat"
                      >
                        <MessageCircle className="h-4 w-4" />
                        {chatBusy ? 'Opening…' : 'Chat with provider'}
                      </button>
                      <PaymentWindowNotice />
                    </form>
                  ) : null}
                </div>
              </Container>
            </section>
          </>
        )}
      </main>
      <Footer />
    </div>
  )
}
