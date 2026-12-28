import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  Loader2,
  RefreshCw,
  Search,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { AdmShell, AdmMast } from '../../components/admin/AdminPrimitives'

const STATUS_LABELS = {
  pending_admin_review: 'Needs review',
  admin_approved: 'Approved',
  awaiting_hotel_acceptance: 'Awaiting hotel',
  active: 'Live',
  declined: 'Declined',
  payment_failed: 'Payment failed',
  expired: 'Expired',
  cancelled: 'Cancelled',
}

const STATUS_TONES = {
  pending_admin_review: 'review',
  admin_approved: 'warn',
  awaiting_hotel_acceptance: 'warn',
  payment_failed: 'warn',
  active: 'ok',
  declined: 'bad',
  cancelled: 'bad',
  expired: 'bad',
}

const LANES = [
  { id: 'pending_admin_review', label: 'Needs review' },
  { id: 'awaiting_hotel_acceptance', label: 'Awaiting hotel' },
  { id: 'active', label: 'Live' },
  { id: 'payment_failed', label: 'Payment failed' },
  { id: 'declined', label: 'Declined' },
  { id: 'expired', label: 'Expired' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'all', label: 'Everything' },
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

function defaultOfferTill() {
  const d = new Date()
  d.setDate(d.getDate() + 14)
  d.setMinutes(0, 0, 0)
  return d.toISOString().slice(0, 16)
}

export default function AdminHotelOffersPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [items, setItems] = useState([])
  const [counts, setCounts] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [lane, setLane] = useState('pending_admin_review')
  const [query, setQuery] = useState('')
  const [selectedId, setSelectedId] = useState(searchParams.get('id') || '')
  const [confirmAction, setConfirmAction] = useState(null)
  const [review, setReview] = useState({
    mode: 'percent',
    approvedPercent: '10',
    approvedPrice: '',
    adminFee: '500',
    offerTill: defaultOfferTill(),
    note: '',
  })

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true)
      const params = new URLSearchParams()
      if (lane && lane !== 'all') params.set('status', lane)
      if (query.trim()) params.set('q', query.trim())
      const { ok, data } = await apiFetch(`/api/admin/hotel-offers?${params}`, {
        token,
      })
      if (ok) {
        setItems(data?.items || [])
        setCounts(data?.counts || {})
      }
      setLoading(false)
    },
    [token, lane, query]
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

  const selected = useMemo(
    () => items.find((o) => String(o._id) === String(selectedId)) || items[0],
    [items, selectedId]
  )

  useEffect(() => {
    if (!selected) return
    setReview((prev) => ({
      ...prev,
      approvedPercent: String(
        selected.approvedPercent || selected.requestedPercent || 10
      ),
      approvedPrice: String(
        selected.approvedPrice || selected.requestedPrice || ''
      ),
      adminFee: String(selected.adminFee || prev.adminFee || '500'),
      offerTill: selected.offerTill
        ? new Date(selected.offerTill).toISOString().slice(0, 16)
        : defaultOfferTill(),
      note: selected.adminNote || '',
    }))
  }, [selected])

  const originalPrice = Number(selected?.originalPrice || 0)

  const computedPrice = useMemo(() => {
    if (review.mode === 'price') return Number(review.approvedPrice) || 0
    const pct = Number(review.approvedPercent) || 0
    return Math.round(originalPrice * (1 - pct / 100))
  }, [originalPrice, review])

  const computedPercent = useMemo(() => {
    if (!originalPrice) return 0
    if (review.mode === 'percent') return Number(review.approvedPercent) || 0
    const price = Number(review.approvedPrice) || 0
    return Math.round(((originalPrice - price) / originalPrice) * 10000) / 100
  }, [originalPrice, review])

  const selectOffer = (offer) => {
    setSelectedId(String(offer._id))
    setSearchParams({ id: String(offer._id) })
  }

  const approve = async () => {
    if (!selected) return
    setSaving(true)
    const body = {
      adminFee: Number(review.adminFee),
      offerTill: new Date(review.offerTill).toISOString(),
      note: review.note,
    }
    if (review.mode === 'percent') {
      body.approvedPercent = Number(review.approvedPercent)
    } else {
      body.approvedPrice = Number(review.approvedPrice)
    }
    const { ok, data } = await apiFetch(
      `/api/admin/hotel-offers/${selected._id}/approve`,
      { method: 'POST', token, body }
    )
    setSaving(false)
    if (!ok) {
      toast.error(data?.message || 'Could not approve')
      return
    }
    toast.success('Approved — hotel must accept and pay the fee')
    load()
  }

  const runConfirm = async () => {
    if (!confirmAction || !selected) return
    const { ok, data } = await apiFetch(
      `/api/admin/hotel-offers/${selected._id}/${confirmAction}`,
      {
        method: 'POST',
        token,
        body: { note: review.note || `${confirmAction} by admin` },
      }
    )
    setConfirmAction(null)
    if (!ok) {
      toast.error(data?.message || 'Action failed')
      return
    }
    toast.success(
      confirmAction === 'decline' ? 'Offer declined' : 'Offer cancelled'
    )
    load()
  }

  const isReviewable = selected?.status === 'pending_admin_review'

  return (
    <AdmShell>
      <AdmMast
        title="Hotel offers"
        subtitle="Set the final discount, administration fee and expiry. Offers only reach tourists after the hotel accepts and pays."
      />
      <div className="gd-adm-body">
        <div className="gd-adx is-embedded">
          <div className="gd-adx-toolbar">
            <div className="gd-adx-lanes">
              {LANES.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className={`gd-adx-lane${lane === l.id ? ' is-on' : ''}`}
                  onClick={() => setLane(l.id)}
                >
                  {l.label}
                  {l.id !== 'all' ? <b>{counts[l.id] || 0}</b> : null}
                </button>
              ))}
            </div>
            <div className="gd-adx-tools">
              <span className="gd-adx-search">
                <Search className="h-4 w-4" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search hotel, room or owner"
                />
              </span>
              <button
                type="button"
                className="gd-adx-refresh"
                onClick={() => load()}
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </button>
            </div>
          </div>

      <div className="gd-adx-work">
        <section className="gd-adx-queue">
          {loading ? (
            <p className="gd-adx-empty">Loading queue…</p>
          ) : items.length === 0 ? (
            <p className="gd-adx-empty">Nothing waiting in this lane.</p>
          ) : (
            items.map((offer) => {
              const tone = STATUS_TONES[offer.status] || 'review'
              const on = String(selected?._id) === String(offer._id)
              return (
                <button
                  key={offer._id}
                  type="button"
                  data-tone={tone}
                  className={`gd-adx-item${on ? ' is-on' : ''}`}
                  onClick={() => selectOffer(offer)}
                >
                  <span className="gd-adx-item-top">
                    <span>
                      <strong>{offer.hotelName || offer.hotel?.name}</strong>
                      <span>{offer.roomName}</span>
                    </span>
                    <span className="gd-adx-tag" data-tone={tone}>
                      {STATUS_LABELS[offer.status] || offer.status}
                    </span>
                  </span>
                  <span className="gd-adx-item-bottom">
                    <span>
                      {offer.requestedPercent}% ·{' '}
                      <b>{money(offer.requestedPrice)}</b>
                    </span>
                    <span>{formatWhen(offer.updatedAt)}</span>
                  </span>
                </button>
              )
            })
          )}
        </section>

        <section className="gd-adx-panel">
          {!selected ? (
            <p className="gd-adx-empty">Select an offer to review it.</p>
          ) : (
            <>
              <div className="gd-adx-panel-head">
                <div>
                  <h2>{selected.roomName}</h2>
                  <p>
                    {selected.hotelName || selected.hotel?.name} ·{' '}
                    {selected.owner?.name || selected.ownerName || 'Owner'}
                  </p>
                </div>
                <span
                  className="gd-adx-tag"
                  data-tone={STATUS_TONES[selected.status] || 'review'}
                >
                  {STATUS_LABELS[selected.status] || selected.status}
                </span>
              </div>

              <div className="gd-adx-panel-body">
                <div>
                  <div className="gd-adx-compare">
                    <div className="gd-adx-compare-col">
                      <em>Normal rate</em>
                      <strong>{money(selected.originalPrice)}</strong>
                      <span>
                        Hotel asked for {selected.requestedPercent}% off
                      </span>
                    </div>
                    <ArrowRight className="gd-adx-compare-arrow h-5 w-5" />
                    <div className="gd-adx-compare-col is-final">
                      <em>{isReviewable ? 'Your final terms' : 'Final terms'}</em>
                      <strong>
                        {money(
                          isReviewable
                            ? computedPrice
                            : selected.approvedPrice || selected.requestedPrice
                        )}
                      </strong>
                      <span>
                        {isReviewable
                          ? `${computedPercent}% off`
                          : `${selected.approvedPercent ?? '—'}% off · fee ${money(
                              selected.adminFee
                            )}`}
                      </span>
                    </div>
                  </div>

                  {isReviewable ? (
                    <div className="gd-adx-form">
                      <div className="gd-adx-seg">
                        <button
                          type="button"
                          className={review.mode === 'percent' ? 'is-on' : ''}
                          onClick={() =>
                            setReview((prev) => ({ ...prev, mode: 'percent' }))
                          }
                        >
                          Set by %
                        </button>
                        <button
                          type="button"
                          className={review.mode === 'price' ? 'is-on' : ''}
                          onClick={() =>
                            setReview((prev) => ({ ...prev, mode: 'price' }))
                          }
                        >
                          Set by price
                        </button>
                      </div>

                      <div className="gd-adx-fields">
                        {review.mode === 'percent' ? (
                          <label className="gd-adx-field">
                            <span>Final discount %</span>
                            <input
                              type="number"
                              min="1"
                              max="95"
                              step="0.5"
                              value={review.approvedPercent}
                              onChange={(e) =>
                                setReview((prev) => ({
                                  ...prev,
                                  approvedPercent: e.target.value,
                                }))
                              }
                            />
                          </label>
                        ) : (
                          <label className="gd-adx-field">
                            <span>Final price (NPR)</span>
                            <input
                              type="number"
                              min="1"
                              value={review.approvedPrice}
                              onChange={(e) =>
                                setReview((prev) => ({
                                  ...prev,
                                  approvedPrice: e.target.value,
                                }))
                              }
                            />
                          </label>
                        )}

                        <label className="gd-adx-field">
                          <span>Administration fee (NPR)</span>
                          <input
                            type="number"
                            min="10"
                            value={review.adminFee}
                            onChange={(e) =>
                              setReview((prev) => ({
                                ...prev,
                                adminFee: e.target.value,
                              }))
                            }
                          />
                        </label>

                        <label className="gd-adx-field">
                          <span>Offer till</span>
                          <input
                            type="datetime-local"
                            value={review.offerTill}
                            onChange={(e) =>
                              setReview((prev) => ({
                                ...prev,
                                offerTill: e.target.value,
                              }))
                            }
                          />
                        </label>
                      </div>

                      <label className="gd-adx-field">
                        <span>Note to hotel</span>
                        <textarea
                          rows={3}
                          value={review.note}
                          onChange={(e) =>
                            setReview((prev) => ({
                              ...prev,
                              note: e.target.value,
                            }))
                          }
                          placeholder="Explain the final terms or any conditions"
                        />
                      </label>

                      <div className="gd-adx-actions">
                        <button
                          type="button"
                          className="gd-adx-btn is-approve"
                          disabled={saving}
                          onClick={approve}
                        >
                          {saving ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Check className="h-4 w-4" />
                          )}
                          Approve and send to hotel
                        </button>
                        <button
                          type="button"
                          className="gd-adx-btn is-reject"
                          onClick={() => setConfirmAction('decline')}
                        >
                          <X className="h-4 w-4" />
                          Decline
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="gd-adx-actions" style={{ marginTop: 16 }}>
                      {['active', 'awaiting_hotel_acceptance'].includes(
                        selected.status
                      ) ? (
                        <button
                          type="button"
                          className="gd-adx-btn is-reject"
                          onClick={() => setConfirmAction('cancel')}
                        >
                          Cancel this offer
                        </button>
                      ) : null}
                    </div>
                  )}
                </div>

                <aside className="gd-adx-side">
                  <dl className="gd-adx-meta">
                    <div>
                      <dt>Owner</dt>
                      <dd>{selected.owner?.email || selected.ownerEmail || '—'}</dd>
                    </div>
                    <div>
                      <dt>Requested</dt>
                      <dd>{money(selected.requestedPrice)}</dd>
                    </div>
                    <div>
                      <dt>Fee</dt>
                      <dd>
                        {selected.adminFee ? money(selected.adminFee) : '—'}
                      </dd>
                    </div>
                    <div>
                      <dt>Runs until</dt>
                      <dd>{formatWhen(selected.offerTill)}</dd>
                    </div>
                    <div>
                      <dt>Updated</dt>
                      <dd>{formatWhen(selected.updatedAt)}</dd>
                    </div>
                  </dl>

                  {selected.adminNote ? (
                    <p className="gd-adx-note">{selected.adminNote}</p>
                  ) : null}

                  <div className="gd-adx-trail">
                    <h3>History</h3>
                    <ol>
                      {(selected.history || [])
                        .slice()
                        .reverse()
                        .map((entry, idx) => (
                          <li key={`${entry.at}-${idx}`}>
                            <strong>
                              {STATUS_LABELS[entry.toStatus] || entry.toStatus}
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
                </aside>
              </div>
            </>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={
          confirmAction === 'decline'
            ? 'Decline this offer?'
            : 'Cancel this offer?'
        }
        message="The room will keep showing its normal price to tourists."
        confirmLabel={confirmAction === 'decline' ? 'Decline' : 'Cancel offer'}
        onConfirm={runConfirm}
        onCancel={() => setConfirmAction(null)}
      />
        </div>
      </div>
    </AdmShell>
  )
}
