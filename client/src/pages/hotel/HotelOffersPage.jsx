import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  BadgePercent,
  CheckCircle2,
  CreditCard,
  Loader2,
  RefreshCw,
  XCircle,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import ConfirmDialog from '../../components/ui/ConfirmDialog'

const STATUS_LABELS = {
  pending_admin_review: 'In admin review',
  admin_approved: 'Approved by admin',
  awaiting_hotel_acceptance: 'Awaiting you',
  active: 'Live',
  declined: 'Declined',
  payment_failed: 'Payment failed',
  expired: 'Expired',
  cancelled: 'Cancelled',
}

/** Colour intent per status: warn = you must act, ok = live, bad = closed. */
const STATUS_TONES = {
  pending_admin_review: 'idle',
  admin_approved: 'warn',
  awaiting_hotel_acceptance: 'warn',
  payment_failed: 'warn',
  active: 'ok',
  declined: 'bad',
  cancelled: 'bad',
  expired: 'bad',
}

const NEEDS_ACTION = [
  'awaiting_hotel_acceptance',
  'admin_approved',
  'payment_failed',
]

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'action', label: 'Needs you' },
  { id: 'live', label: 'Live' },
  { id: 'review', label: 'In review' },
  { id: 'closed', label: 'Closed' },
]

function money(n) {
  return `NPR ${Number(n || 0).toLocaleString()}`
}

function formatWhen(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function HotelOffersPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [rooms, setRooms] = useState([])
  const [offers, setOffers] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [payingId, setPayingId] = useState(null)
  const [tab, setTab] = useState('all')
  const [selectedId, setSelectedId] = useState(searchParams.get('id') || '')
  const [confirmDecline, setConfirmDecline] = useState(null)
  const [form, setForm] = useState({
    roomId: '',
    requestedPercent: 10,
    note: '',
  })

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true)
      const [roomRes, offerRes] = await Promise.all([
        apiFetch('/api/hotel/offers/rooms', { token }),
        apiFetch('/api/hotel/offers', { token }),
      ])
      if (roomRes.ok) {
        const nextRooms = roomRes.data?.rooms || []
        setRooms(nextRooms)
        setForm((prev) =>
          prev.roomId
            ? prev
            : {
                ...prev,
                roomId: nextRooms[0]?._id ? String(nextRooms[0]._id) : '',
              }
        )
      }
      if (offerRes.ok) setOffers(offerRes.data?.items || [])
      setLoading(false)
    },
    [token]
  )

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const refresh = () => load({ silent: true })
    const id = window.setInterval(refresh, 8000)
    window.addEventListener('gd:offers-updated', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('gd:offers-updated', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [load])

  useEffect(() => {
    const id = searchParams.get('id')
    if (id) setSelectedId(id)
  }, [searchParams])

  const selectedRoom = useMemo(
    () => rooms.find((r) => String(r._id) === String(form.roomId)),
    [rooms, form.roomId]
  )

  const originalPrice = Number(selectedRoom?.pricePerNight || 0)
  const percent = Number(form.requestedPercent) || 0
  const previewPrice = originalPrice
    ? Math.round(originalPrice * (1 - percent / 100))
    : 0

  const counts = useMemo(
    () => ({
      live: offers.filter((o) => o.status === 'active').length,
      review: offers.filter((o) => o.status === 'pending_admin_review').length,
      action: offers.filter((o) => NEEDS_ACTION.includes(o.status)).length,
    }),
    [offers]
  )

  const visibleOffers = useMemo(() => {
    if (tab === 'action') return offers.filter((o) => NEEDS_ACTION.includes(o.status))
    if (tab === 'live') return offers.filter((o) => o.status === 'active')
    if (tab === 'review')
      return offers.filter((o) => o.status === 'pending_admin_review')
    if (tab === 'closed')
      return offers.filter((o) =>
        ['declined', 'cancelled', 'expired'].includes(o.status)
      )
    return offers
  }, [offers, tab])

  const selectOffer = (offer) => {
    const id = String(offer._id)
    const next = id === String(selectedId) ? '' : id
    setSelectedId(next)
    setSearchParams(next ? { id: next } : {})
  }

  const submitRequest = async (e) => {
    e.preventDefault()
    if (!form.roomId) {
      toast.error('Select a room first')
      return
    }
    setSubmitting(true)
    const { ok, data } = await apiFetch('/api/hotel/offers', {
      method: 'POST',
      token,
      body: {
        roomId: form.roomId,
        requestedPercent: Number(form.requestedPercent),
        note: form.note,
      },
    })
    setSubmitting(false)
    if (!ok) {
      toast.error(data?.message || 'Could not submit offer request')
      return
    }
    toast.success('Offer request sent to admin')
    setForm((prev) => ({ ...prev, note: '', requestedPercent: 10 }))
    if (data?.offer?._id) {
      setSelectedId(String(data.offer._id))
      setSearchParams({ id: String(data.offer._id) })
    }
    load()
  }

  const acceptAndPay = async (offer) => {
    setPayingId(offer._id)
    const { ok, data } = await apiFetch(
      `/api/hotel/offers/${offer._id}/accept-pay`,
      { method: 'POST', token }
    )
    setPayingId(null)
    if (!ok) {
      toast.error(data?.message || 'Could not start payment')
      load()
      return
    }
    if (!data?.paymentUrl) {
      toast.error('Khalti did not return a payment link')
      return
    }
    toast.info('Redirecting to Khalti…')
    window.location.href = data.paymentUrl
  }

  const declineOffer = async () => {
    if (!confirmDecline) return
    const { ok, data } = await apiFetch(
      `/api/hotel/offers/${confirmDecline._id}/decline`,
      { method: 'POST', token, body: { note: 'Declined by hotel' } }
    )
    setConfirmDecline(null)
    if (!ok) {
      toast.error(data?.message || 'Could not decline')
      return
    }
    toast.success('Offer declined — room keeps its normal price')
    load()
  }

  const cancelOffer = async (offer) => {
    const { ok, data } = await apiFetch(`/api/hotel/offers/${offer._id}/cancel`, {
      method: 'POST',
      token,
      body: { note: 'Cancelled by hotel' },
    })
    if (!ok) {
      toast.error(data?.message || 'Could not cancel')
      return
    }
    toast.success('Offer cancelled')
    load()
  }

  return (
    <div className="gd-ofr">
      <header className="gd-guide-bookings-mast">
        <div>
          <span className="gd-guide-bookings-kicker">Discount console</span>
          <h1>Room offers</h1>
          <p>Submit room discount requests and track admin approvals.</p>
        </div>

        <div className="gd-guide-bookings-mast-actions">
          <div className="gd-ofr-stats">
            <div>
              <strong>{counts.live}</strong>
              <span>Live</span>
            </div>
            <div>
              <strong>{counts.review}</strong>
              <span>In review</span>
            </div>
            <div>
              <strong>{counts.action}</strong>
              <span>Needs you</span>
            </div>
          </div>
          <button
            type="button"
            className="gd-ofr-refresh"
            onClick={() => load()}
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </header>

      <div className="gd-ofr-body">
        <aside className="gd-ofr-sheet">
          <div className="gd-ofr-sheet-head">
            <h2>New request</h2>
            <span>{rooms.length} rooms</span>
          </div>

          <form onSubmit={submitRequest}>
            <div className="gd-ofr-section">
              <span className="gd-ofr-label">Choose a room</span>
              {rooms.length === 0 ? (
                <p className="gd-ofr-empty">No rooms available yet.</p>
              ) : (
                <div className="gd-ofr-rooms">
                  {rooms.map((room) => (
                    <button
                      key={room._id}
                      type="button"
                      className={`gd-ofr-room${
                        String(form.roomId) === String(room._id) ? ' is-on' : ''
                      }`}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          roomId: String(room._id),
                        }))
                      }
                    >
                      <strong>{room.name}</strong>
                      <span>{money(room.pricePerNight)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="gd-ofr-section">
              <span className="gd-ofr-label">Discount you want</span>
              <div className="gd-ofr-pct">
                <input
                  type="range"
                  min="1"
                  max="95"
                  step="1"
                  value={form.requestedPercent}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      requestedPercent: Number(e.target.value),
                    }))
                  }
                />
                <span className="gd-ofr-pct-value">
                  <input
                    type="number"
                    min="1"
                    max="95"
                    value={form.requestedPercent}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        requestedPercent: e.target.value,
                      }))
                    }
                  />
                  %
                </span>
              </div>

              <div className="gd-ofr-calc">
                <p className="gd-ofr-calc-row">
                  Normal rate <b>{money(originalPrice)}</b>
                </p>
                <p className="gd-ofr-calc-row">
                  You give away{' '}
                  <b>{money(Math.max(0, originalPrice - previewPrice))}</b>
                </p>
                <p className="gd-ofr-calc-row gd-ofr-calc-total">
                  Guest would pay <b>{money(previewPrice)}</b>
                </p>
              </div>
            </div>

            <div className="gd-ofr-section">
              <span className="gd-ofr-label">Note to admin (optional)</span>
              <textarea
                className="gd-ofr-note"
                rows={3}
                value={form.note}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, note: e.target.value }))
                }
                placeholder="Off-season push, long-stay promotion, launch discount…"
              />
            </div>

            <div className="gd-ofr-section">
              <button
                type="submit"
                className="gd-ofr-cta"
                disabled={submitting || !rooms.length}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <BadgePercent className="h-4 w-4" />
                )}
                Send for admin review
              </button>
            </div>
          </form>
        </aside>

        <section className="gd-ofr-sheet">
          <div className="gd-ofr-sheet-head">
            <h2>Offer pipeline</h2>
            <div className="gd-ofr-tabs">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={`gd-ofr-tab${tab === t.id ? ' is-on' : ''}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <p className="gd-ofr-empty">Loading offers…</p>
          ) : visibleOffers.length === 0 ? (
            <p className="gd-ofr-empty">
              Nothing here yet. Pick a room on the left and send your first
              discount request.
            </p>
          ) : (
            <ul className="gd-ofr-rows">
              {visibleOffers.map((offer) => {
                const open = String(selectedId) === String(offer._id)
                const tone = STATUS_TONES[offer.status] || 'idle'
                const finalPrice = offer.approvedPrice || offer.requestedPrice
                return (
                  <li key={offer._id}>
                    <button
                      type="button"
                      data-tone={tone}
                      className={`gd-ofr-row${open ? ' is-on' : ''}`}
                      onClick={() => selectOffer(offer)}
                    >
                      <span className="gd-ofr-row-main">
                        <strong>{offer.roomName || 'Room'}</strong>
                        <span>
                          {offer.approvedPercent ?? offer.requestedPercent}% ·
                          requested {formatWhen(offer.createdAt)}
                        </span>
                      </span>
                      <span className="gd-ofr-row-price">
                        <s>{money(offer.originalPrice)}</s>
                        {money(finalPrice)}
                      </span>
                      <span className="gd-ofr-chip" data-tone={tone}>
                        {STATUS_LABELS[offer.status] || offer.status}
                      </span>
                    </button>

                    {open ? (
                      <div className="gd-ofr-detail">
                        <div>
                          <dl className="gd-ofr-facts">
                            <div>
                              <dt>Normal rate</dt>
                              <dd>{money(offer.originalPrice)}</dd>
                            </div>
                            <div>
                              <dt>You requested</dt>
                              <dd>
                                {offer.requestedPercent}% ·{' '}
                                {money(offer.requestedPrice)}
                              </dd>
                            </div>
                            <div>
                              <dt>Admin final</dt>
                              <dd>
                                {offer.approvedPercent != null
                                  ? `${offer.approvedPercent}% · ${money(
                                      offer.approvedPrice
                                    )}`
                                  : 'Not decided yet'}
                              </dd>
                            </div>
                            <div>
                              <dt>Administration fee</dt>
                              <dd>
                                {offer.adminFee ? money(offer.adminFee) : '—'}
                              </dd>
                            </div>
                            <div>
                              <dt>Runs until</dt>
                              <dd>{formatWhen(offer.offerTill)}</dd>
                            </div>
                            <div>
                              <dt>Last update</dt>
                              <dd>{formatWhen(offer.updatedAt)}</dd>
                            </div>
                          </dl>

                          {offer.adminNote ? (
                            <p className="gd-ofr-adminnote">
                              <strong>Admin note: </strong>
                              {offer.adminNote}
                            </p>
                          ) : null}

                          <div className="gd-ofr-actions">
                            {NEEDS_ACTION.includes(offer.status) ? (
                              <>
                                <button
                                  type="button"
                                  className="gd-ofr-cta"
                                  disabled={payingId === offer._id}
                                  onClick={() => acceptAndPay(offer)}
                                >
                                  {payingId === offer._id ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                  ) : (
                                    <CreditCard className="h-4 w-4" />
                                  )}
                                  Accept &amp; pay {money(offer.adminFee)}
                                </button>
                                <button
                                  type="button"
                                  className="gd-ofr-ghost is-bad"
                                  onClick={() => setConfirmDecline(offer)}
                                >
                                  <XCircle className="h-4 w-4" />
                                  Decline
                                </button>
                              </>
                            ) : null}

                            {['pending_admin_review', 'active'].includes(
                              offer.status
                            ) ? (
                              <button
                                type="button"
                                className="gd-ofr-ghost"
                                onClick={() => cancelOffer(offer)}
                              >
                                Cancel offer
                              </button>
                            ) : null}
                          </div>

                          {offer.status === 'active' ? (
                            <p className="gd-ofr-live">
                              <CheckCircle2 className="h-4 w-4" />
                              Visible to tourists until{' '}
                              {formatWhen(offer.offerTill)}
                            </p>
                          ) : null}
                        </div>

                        <div className="gd-ofr-trail">
                          <h3>Activity</h3>
                          <ol>
                            {(offer.history || [])
                              .slice()
                              .reverse()
                              .map((entry, idx) => (
                                <li key={`${entry.at}-${idx}`}>
                                  <strong>
                                    {STATUS_LABELS[entry.toStatus] ||
                                      entry.toStatus}
                                  </strong>
                                  <span>
                                    {entry.actorRole || 'system'} ·{' '}
                                    {formatWhen(entry.at)}
                                  </span>
                                  {entry.note ? <p>{entry.note}</p> : null}
                                </li>
                              ))}
                          </ol>
                        </div>
                      </div>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(confirmDecline)}
        title="Decline this offer?"
        message="The room will keep its normal price. You can request a new discount later."
        confirmLabel="Decline offer"
        onConfirm={declineOffer}
        onCancel={() => setConfirmDecline(null)}
      />
    </div>
  )
}
