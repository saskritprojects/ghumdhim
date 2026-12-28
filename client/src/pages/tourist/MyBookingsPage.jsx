import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import PaymentDeadline from '../../components/bookings/PaymentDeadline'
import {
  canPayBooking,
  hasInvoice,
  invoiceLabel,
  paymentLabel,
  paymentTone,
  refundNote,
} from '../../utils/paymentDisplay'
import { bookingDisplayName, bookingTypeLabel } from '../../utils/bookingDisplayName'

const LANES = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'completed', label: 'Done' },
  { id: 'cancelled', label: 'Closed' },
]

const KINDS = [
  { id: 'all', label: 'Any type' },
  { id: 'hotel', label: 'Stay' },
  { id: 'guide', label: 'Guide' },
  { id: 'activity', label: 'Activity' },
  { id: 'package', label: 'Package' },
]

function extractList(data) {
  if (!data) return []
  if (Array.isArray(data)) return data
  return data.items || data.bookings || []
}

function fmtDate(d) {
  if (!d) return ''
  const dt = new Date(d)
  if (Number.isNaN(dt.getTime())) return String(d).slice(0, 10)
  return dt.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function bookingWindow(b) {
  const start = b.checkIn || b.startDate || b.date || null
  const end = b.checkOut || b.endDate || null
  const a = fmtDate(start)
  const z = fmtDate(end)
  const window =
    a && z && a !== z ? `${a} – ${z}` : a || z || 'Dates pending'
  if (b.type === 'activity' && b.timeSlot) return `${window} · ${b.timeSlot}`
  return window
}

function partyLabel(b) {
  if (b.type === 'hotel') return `${b.guests || 1} guest${b.guests === 1 ? '' : 's'}`
  if (b.type === 'activity') {
    return `${b.participants || 1} participant${b.participants === 1 ? '' : 's'}`
  }
  return `${b.travellers || 1} traveller${b.travellers === 1 ? '' : 's'}`
}

function laneOf(status) {
  const s = String(status || '').toLowerCase()
  if (s === 'pending' || s === 'accepted') return 'pending'
  if (s === 'confirmed' || s === 'upcoming' || s === 'active') return 'confirmed'
  if (s === 'completed') return 'completed'
  if (s === 'cancelled' || s === 'rejected') return 'cancelled'
  return s || 'pending'
}

function createdMs(b) {
  const d = b.createdAt || b.updatedAt
  const t = d ? new Date(d).getTime() : 0
  return Number.isFinite(t) ? t : 0
}

function rescheduleBody(b, dates) {
  if (b.type === 'hotel') {
    return {
      newCheckIn: dates.startDate,
      newCheckOut: dates.endDate,
      reason: 'Tourist requested new dates',
    }
  }
  if (b.type === 'guide' || b.type === 'package') {
    return {
      newStartDate: dates.startDate,
      newEndDate: dates.endDate,
      reason: 'Tourist requested new dates',
    }
  }
  return {
    newDate: dates.startDate,
    newTimeSlot: dates.timeSlot || '',
    reason: 'Tourist requested new date',
  }
}

export default function MyBookingsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [lane, setLane] = useState('all')
  const [kind, setKind] = useState('all')
  const [rescheduleId, setRescheduleId] = useState(null)
  const [dates, setDates] = useState({ startDate: '', endDate: '', timeSlot: '' })
  const [reviewFor, setReviewFor] = useState(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [cancelId, setCancelId] = useState(null)

  const chatBodyFor = (b) => {
    const hotelId = b.hotel?._id || b.hotel
    const guideId = b.guide?._id || b.guide
    const activityId = b.activity?._id || b.activity
    const packageId = b.package?._id || b.package
    if (b.type === 'hotel' && hotelId) return { hotelId }
    if (b.type === 'guide' && guideId) return { guideId }
    if (b.type === 'activity' && activityId) return { activityId }
    if (b.type === 'package' && packageId) return { packageId }
    return null
  }

  const openChat = async (b) => {
    const body = chatBodyFor(b)
    if (!body) {
      navigate('/tourist/chat')
      return
    }
    const id = b.id || b._id
    setBusyId(id)
    const { ok, data } = await apiFetch('/api/chat/conversations', {
      method: 'POST',
      token,
      body,
    })
    setBusyId(null)
    if (!ok) {
      toast.error(data?.message || 'Could not open chat')
      return
    }
    const conversationId = data?.conversation?._id || data?.conversation?.id
    navigate(
      conversationId
        ? `/tourist/chat?conversation=${encodeURIComponent(conversationId)}`
        : '/tourist/chat'
    )
  }

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/bookings', { token })
    setBookings(ok ? extractList(data) : [])
    setLoading(false)
  }, [token])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const refresh = () => load()
    window.addEventListener('gd:bookings-updated', refresh)
    return () => window.removeEventListener('gd:bookings-updated', refresh)
  }, [load])

  const counts = useMemo(() => {
    const next = { all: bookings.length }
    LANES.forEach((l) => {
      if (l.id === 'all') return
      next[l.id] = bookings.filter((b) => laneOf(b.status) === l.id).length
    })
    return next
  }, [bookings])

  const visible = useMemo(() => {
    return bookings
      .filter((b) => (lane === 'all' ? true : laneOf(b.status) === lane))
      .filter((b) => (kind === 'all' ? true : b.type === kind))
      .slice()
      .sort((a, b) => createdMs(b) - createdMs(a))
  }, [bookings, lane, kind])

  const act = async (id, action, body) => {
    setBusyId(id)
    const { ok, data } = await apiFetch(`/api/bookings/${id}/${action}`, {
      method: 'POST',
      token,
      body,
    })
    setBusyId(null)
    if (!ok) {
      toast.error(data?.message || 'Action failed')
      return
    }
    toast.success(data?.message || `${action} successful`)
    setRescheduleId(null)
    load()
  }

  const submitReview = async (b) => {
    const targetType = b.type === 'package' ? 'hotel' : b.type
    const targetId =
      b.hotel?._id ||
      b.hotel ||
      b.guide?._id ||
      b.guide ||
      b.activity?._id ||
      b.activity
    if (!targetId) {
      toast.error('Cannot review this booking')
      return
    }
    const id = b._id || b.id
    setBusyId(id)
    const { ok, data } = await apiFetch('/api/reviews', {
      method: 'POST',
      token,
      body: {
        targetType,
        targetId,
        rating: Number(rating),
        comment,
        bookingId: id,
      },
    })
    setBusyId(null)
    if (!ok) {
      toast.error(data?.message || 'Review failed')
      return
    }
    toast.success('Review submitted')
    setReviewFor(null)
    setComment('')
  }

  return (
    <div className="gd-bk">
      <header className="gd-bk-mast">
        <div>
          <span>Reservation counter</span>
          <h1>My bookings</h1>
          <p>Hotels, guides, activities, and packages — one ticket rack.</p>
        </div>
        <div className="gd-bk-total">
          <b>{loading ? '—' : bookings.length}</b>
          <em>on file</em>
        </div>
      </header>

      <div className="gd-bk-lanes" role="tablist" aria-label="Booking status">
        {LANES.map((l) => (
          <button
            key={l.id}
            type="button"
            role="tab"
            aria-selected={lane === l.id}
            className={lane === l.id ? 'is-on' : ''}
            onClick={() => setLane(l.id)}
          >
            <strong>{loading ? '—' : counts[l.id] || 0}</strong>
            <span>{l.label}</span>
          </button>
        ))}
      </div>

      <div className="gd-bk-kinds">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            className={kind === k.id ? 'is-on' : ''}
            onClick={() => setKind(k.id)}
          >
            {k.label}
          </button>
        ))}
      </div>

      {loading ? (
        <ul className="gd-bk-rack">
          {[0, 1, 2].map((n) => (
            <li key={n} className="gd-bk-ticket is-skel" aria-hidden="true">
              <i className="gd-bk-rail" />
              <div className="gd-bk-body">
                <div className="gd-bk-skel" />
                <div className="gd-bk-skel is-short" />
              </div>
            </li>
          ))}
        </ul>
      ) : bookings.length === 0 ? (
        <div className="gd-bk-empty">
          <span>00</span>
          <h2>No tickets yet</h2>
          <p>Request a stay, guide, activity, or package — it will land here.</p>
          <div className="gd-bk-empty-links">
            <Link to="/hotels">Hotels</Link>
            <Link to="/guides">Guides</Link>
            <Link to="/activities">Activities</Link>
            <Link to="/packages">Packages</Link>
          </div>
        </div>
      ) : visible.length === 0 ? (
        <div className="gd-bk-empty">
          <span>—</span>
          <h2>Nothing in this lane</h2>
          <p>Try another status or type. Your other bookings are still on file.</p>
          <button
            type="button"
            className="gd-bk-ghost"
            onClick={() => {
              setLane('all')
              setKind('all')
            }}
          >
            Show all
          </button>
        </div>
      ) : (
        <ul className="gd-bk-rack">
          {visible.map((b) => {
            const id = b.id || b._id
            const status = String(b.status || 'pending').toLowerCase()
            const closed = ['cancelled', 'rejected', 'completed'].includes(status)
            const resPending = b.rescheduleRequest?.status === 'pending'
            const busy = busyId === id
            return (
              <li key={id} className={`gd-bk-ticket is-${b.type || 'hotel'}`}>
                <i className="gd-bk-rail" aria-hidden="true" />
                <div className="gd-bk-body">
                  <div className="gd-bk-top">
                    <div>
                      <p className="gd-bk-kind">{bookingTypeLabel(b.type)}</p>
                      <h2>{bookingDisplayName(b)}</h2>
                      <p className="gd-bk-meta">
                        {bookingWindow(b)}
                        <span>·</span>
                        {partyLabel(b)}
                        {b.roomName ? (
                          <>
                            <span>·</span>
                            {b.roomName}
                          </>
                        ) : null}
                        {b.destinationLabel ? (
                          <>
                            <span>·</span>
                            {b.destinationLabel}
                          </>
                        ) : null}
                      </p>
                    </div>
                    <div className="gd-bk-fare">
                      <em className={`gd-bk-stamp is-${laneOf(status)}`}>
                        {status}
                      </em>
                      <strong>
                        NPR {Number(b.totalAmount || 0).toLocaleString()}
                      </strong>
                      <small>{invoiceLabel(b)}</small>
                    </div>
                  </div>

                  {resPending ? (
                    <p className="gd-bk-note">Reschedule request is waiting on the host.</p>
                  ) : null}
                  <div className={`gd-bk-payment is-${paymentTone(b)}`}>
                    <span>{paymentLabel(b)}</span>
                    <strong>
                      {b.paymentStatus === 'paid' && b.paidAmount
                        ? `NPR ${Number(b.paidAmount).toLocaleString()}`
                        : b.paymentStatus === 'refunded'
                          ? `Returned · NPR ${Number(
                              b.refundAmount || b.paidAmount || 0
                            ).toLocaleString()}`
                          : `Due · NPR ${Number(b.totalAmount || 0).toLocaleString()}`}
                    </strong>
                  </div>
                  <PaymentDeadline booking={b} />
                  {refundNote(b) ? (
                    <p className="gd-bk-note">{refundNote(b)}</p>
                  ) : null}

                  <div className="gd-bk-actions">
                    {canPayBooking(b) ? (
                      <Link
                        className="gd-bk-pay"
                        to={`/tourist/bookings/${id}/payment`}
                      >
                        Pay with Khalti
                      </Link>
                    ) : null}
                    {hasInvoice(b) ? (
                      <Link
                        className="gd-bk-ghost"
                        to={`/tourist/bookings/${id}/invoice`}
                      >
                        View invoice
                      </Link>
                    ) : null}
                    {!closed ? (
                      <>
                        <button
                          type="button"
                          className="gd-bk-ghost"
                          disabled={busy}
                          onClick={() => setCancelId(id)}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          className="gd-bk-ghost"
                          disabled={busy}
                          onClick={() => {
                            setReviewFor(null)
                            setRescheduleId(id)
                            setDates({
                              startDate: String(
                                b.checkIn || b.startDate || b.date || ''
                              ).slice(0, 10),
                              endDate: String(
                                b.checkOut || b.endDate || ''
                              ).slice(0, 10),
                              timeSlot: b.timeSlot || '',
                            })
                          }}
                        >
                          Reschedule
                        </button>
                      </>
                    ) : null}
                    {status === 'completed' ? (
                      <button
                        type="button"
                        className="gd-bk-solid"
                        disabled={busy}
                        onClick={() => {
                          setRescheduleId(null)
                          setReviewFor(id)
                          setRating(5)
                          setComment('')
                        }}
                      >
                        Review
                      </button>
                    ) : null}
                    {chatBodyFor(b) ? (
                      <button
                        type="button"
                        className="gd-bk-ghost"
                        disabled={busy}
                        onClick={() => openChat(b)}
                      >
                        Chat
                      </button>
                    ) : null}
                  </div>

                  {rescheduleId === id ? (
                    <div className="gd-bk-drawer">
                      <p>Request new dates</p>
                      <div className="gd-bk-dates">
                        <label>
                          <span>{b.type === 'activity' ? 'Date' : 'Start'}</span>
                          <input
                            type="date"
                            value={dates.startDate}
                            onChange={(e) =>
                              setDates((p) => ({
                                ...p,
                                startDate: e.target.value,
                              }))
                            }
                          />
                        </label>
                        {b.type !== 'activity' ? (
                          <label>
                            <span>End</span>
                            <input
                              type="date"
                              value={dates.endDate}
                              onChange={(e) =>
                                setDates((p) => ({
                                  ...p,
                                  endDate: e.target.value,
                                }))
                              }
                            />
                          </label>
                        ) : b.activity?.timeSlots?.length || b.timeSlot ? (
                          <label>
                            <span>Time slot</span>
                            <input
                              type="time"
                              value={dates.timeSlot || ''}
                              onChange={(e) =>
                                setDates((p) => ({
                                  ...p,
                                  timeSlot: e.target.value,
                                }))
                              }
                            />
                          </label>
                        ) : null}
                        <button
                          type="button"
                          className="gd-bk-solid"
                          disabled={busy || !dates.startDate}
                          onClick={() =>
                            act(id, 'reschedule', rescheduleBody(b, dates))
                          }
                        >
                          {busy ? 'Sending…' : 'Send request'}
                        </button>
                        <button
                          type="button"
                          className="gd-bk-ghost"
                          onClick={() => setRescheduleId(null)}
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {reviewFor === id ? (
                    <div className="gd-bk-drawer">
                      <p>How was this booking?</p>
                      <div className="gd-bk-stars" role="radiogroup" aria-label="Rating">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={Number(rating) === n}
                            className={n <= Number(rating) ? 'is-on' : ''}
                            onClick={() => setRating(n)}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={3}
                        placeholder="A short note for the host"
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                      />
                      <div className="gd-bk-dates">
                        <button
                          type="button"
                          className="gd-bk-solid"
                          disabled={busy}
                          onClick={() => submitReview(b)}
                        >
                          {busy ? 'Sending…' : 'Submit review'}
                        </button>
                        <button
                          type="button"
                          className="gd-bk-ghost"
                          onClick={() => setReviewFor(null)}
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(cancelId)}
        title="Cancel this booking?"
        message="This cannot be undone. Refunds follow the provider's cancellation policy."
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
        onCancel={() => setCancelId(null)}
        onConfirm={() => {
          const id = cancelId
          setCancelId(null)
          if (id) act(id, 'cancel')
        }}
      />
    </div>
  )
}
