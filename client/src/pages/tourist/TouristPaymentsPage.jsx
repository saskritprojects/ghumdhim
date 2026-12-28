import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CreditCard,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import PaymentDeadline from '../../components/bookings/PaymentDeadline'
import { bookingDisplayName, bookingTypeLabel } from '../../utils/bookingDisplayName'
import {
  hasInvoice,
  invoiceLabel,
  isPaymentDeadlinePassed,
  paymentLabel,
  paymentTone,
  refundNote,
} from '../../utils/paymentDisplay'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unpaid', label: 'Unpaid' },
  { id: 'initiated', label: 'Processing' },
  { id: 'paid', label: 'Paid' },
  { id: 'failed', label: 'Failed' },
  { id: 'refunded', label: 'Refunded' },
]

function money(value) {
  return `NPR ${Number(value || 0).toLocaleString()}`
}

function formatWhen(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function listingName(b) {
  return bookingDisplayName(b)
}

function canPay(b) {
  const pay = String(b.paymentStatus || 'unpaid').toLowerCase()
  const status = String(b.status || '').toLowerCase()
  if (['paid', 'refunded'].includes(pay)) return false
  if (isPaymentDeadlinePassed(b)) return false
  return !['cancelled', 'rejected', 'completed'].includes(status)
}

export default function TouristPaymentsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [filter, setFilter] = useState('all')
  const [items, setItems] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async (silent = false) => {
    if (silent !== true) setLoading(true)
    const params = new URLSearchParams()
    if (filter !== 'all') params.set('status', filter)
    const qs = params.toString()
    const { ok, data } = await apiFetch(
      `/api/payments/mine${qs ? `?${qs}` : ''}`,
      { token }
    )
    setItems(ok ? data?.items || [] : [])
    setSummary(ok ? data?.summary || null : null)
    setLoading(false)
  }, [token, filter])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const refresh = () => load(true)
    window.addEventListener('gd:bookings-updated', refresh)
    return () => window.removeEventListener('gd:bookings-updated', refresh)
  }, [load])

  const refreshAttempt = async (booking) => {
    const attempt = booking.attempts?.[0]
    if (!attempt?._id) {
      toast.info('No payment attempt to refresh yet')
      return
    }
    setBusyId(booking._id)
    const { ok, data } = await apiFetch(
      `/api/payments/status?attemptId=${encodeURIComponent(attempt._id)}`,
      { token }
    )
    setBusyId(null)
    if (!ok) {
      toast.error(data?.message || 'Could not refresh payment')
      return
    }
    toast.success(data.paid ? 'Payment confirmed' : 'Still awaiting confirmation')
    load()
  }

  const cards = useMemo(
    () => [
      {
        label: 'Paid volume',
        value: money(summary?.totalPaid || 0),
        hint: `${summary?.paid || 0} settled bookings`,
      },
      {
        label: 'Awaiting payment',
        value: String((summary?.unpaid || 0) + (summary?.failed || 0)),
        hint: `${summary?.initiated || 0} currently processing`,
      },
      {
        label: 'Refunds',
        value: String(summary?.refunded || 0),
        hint: `${summary?.refundPending || 0} pending`,
      },
    ],
    [summary]
  )

  return (
    <div className="gd-paymgmt">
      <header className="gd-paymgmt-mast">
        <div>
          <span>Khalti ledger</span>
          <h1>Payments</h1>
          <p>
            Track every booking payment, open checkout, and follow refunds in one
            place.
          </p>
        </div>
        <button type="button" className="gd-paymgmt-refresh" onClick={load}>
          <RefreshCw size={15} /> Refresh
        </button>
      </header>

      <section className="gd-paymgmt-cards">
        {cards.map((card) => (
          <article key={card.label}>
            <span>{card.label}</span>
            <strong>{loading ? '—' : card.value}</strong>
            <em>{card.hint}</em>
          </article>
        ))}
      </section>

      <div className="gd-paymgmt-filters" role="tablist">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className={filter === item.id ? 'is-on' : ''}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="gd-paymgmt-empty">Loading payments…</p>
      ) : !items.length ? (
        <div className="gd-paymgmt-empty">
          <Wallet size={28} />
          <h2>No payments in this view</h2>
          <p>Create a booking to start paying with Khalti.</p>
          <Link to="/tourist/bookings">Go to bookings</Link>
        </div>
      ) : (
        <ul className="gd-paymgmt-list">
          {items.map((booking) => {
            const id = booking._id
            const pay = String(booking.paymentStatus || 'unpaid')
            const latest = booking.attempts?.[0]
            return (
              <li key={id} className={`gd-paymgmt-row is-${pay}`}>
                <div className="gd-paymgmt-main">
                  <div className="gd-paymgmt-icon">
                    {pay === 'paid' ? <ShieldCheck size={18} /> : <CreditCard size={18} />}
                  </div>
                  <div>
                    <h2>{listingName(booking)}</h2>
                    <p>
                      {bookingTypeLabel(booking.type)} · {booking.status} · {invoiceLabel(booking)}
                    </p>
                    <PaymentDeadline booking={booking} />
                    {refundNote(booking) ? (
                      <p className="gd-paymgmt-meta">{refundNote(booking)}</p>
                    ) : null}
                    <p className="gd-paymgmt-meta">
                      {latest
                        ? `Latest attempt ${latest.status}${
                            latest.referenceCode
                              ? ` · ${latest.referenceCode}`
                              : ''
                          }`
                        : 'No Khalti attempt yet'}
                      {' · '}
                      Updated {formatWhen(booking.updatedAt)}
                    </p>
                  </div>
                </div>

                <div className="gd-paymgmt-side">
                  <strong className={`gd-paymgmt-badge is-${paymentTone(booking)}`}>
                    {paymentLabel(booking)}
                  </strong>
                  <em>
                    {pay === 'refunded'
                      ? `Returned ${money(
                          booking.refundAmount || booking.paidAmount
                        )}`
                      : pay === 'paid'
                        ? money(booking.paidAmount || booking.totalAmount)
                        : `Due ${money(booking.totalAmount)}`}
                  </em>
                  <div className="gd-paymgmt-actions">
                    {canPay(booking) ? (
                      <Link
                        className="gd-paymgmt-pay"
                        to={`/tourist/bookings/${id}/payment`}
                      >
                        Pay with Khalti
                      </Link>
                    ) : null}
                    {hasInvoice(booking) ? (
                      <Link
                        className="gd-paymgmt-ghost"
                        to={`/tourist/bookings/${id}/invoice`}
                      >
                        <ReceiptText size={14} /> Invoice
                      </Link>
                    ) : null}
                    {latest ? (
                      <button
                        type="button"
                        className="gd-paymgmt-ghost"
                        disabled={busyId === id}
                        onClick={() => refreshAttempt(booking)}
                      >
                        {busyId === id ? 'Checking…' : 'Refresh status'}
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
