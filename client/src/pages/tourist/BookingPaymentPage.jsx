import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  LockKeyhole,
  ReceiptText,
  ShieldCheck,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import { startKhaltiPayment } from '../../utils/khaltiPay'
import { bookingDisplayName } from '../../utils/bookingDisplayName'
import PaymentDeadline from '../../components/bookings/PaymentDeadline'
import { isPaymentDeadlinePassed } from '../../utils/paymentDisplay'

function money(value) {
  return `NPR ${Number(value || 0).toLocaleString()}`
}

function formatDate(value) {
  if (!value) return 'Dates pending'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function BookingPaymentPage() {
  const { id } = useParams()
  const { token } = useAuth()
  const toast = useToast()
  const [booking, setBooking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const load = () =>
      apiFetch(`/api/bookings/${id}`, { token }).then(({ ok, data }) => {
        if (!active) return
        if (ok) {
          setBooking(data.booking)
          setError('')
        } else setError(data?.message || 'Could not load payment details')
        setLoading(false)
      })
    load()
    window.addEventListener('gd:bookings-updated', load)
    return () => {
      active = false
      window.removeEventListener('gd:bookings-updated', load)
    }
  }, [id, token])

  const pay = async () => {
    setPaying(true)
    try {
      await startKhaltiPayment({ bookingId: id, token })
    } catch (err) {
      toast.error(err.message || 'Could not start Khalti payment')
      setPaying(false)
    }
  }

  if (loading) return <div className="gd-checkout-state">Loading checkout…</div>
  if (error || !booking) {
    return (
      <div className="gd-checkout-state">
        <CreditCard />
        <h1>Checkout unavailable</h1>
        <p>{error || 'This booking could not be found.'}</p>
        <Link to="/tourist/bookings">Back to bookings</Link>
      </div>
    )
  }

  const paid = booking.paymentStatus === 'paid'
  const refunded = booking.paymentStatus === 'refunded'
  const closed = ['cancelled', 'rejected', 'completed'].includes(booking.status)
  const canPay = !paid && !refunded && !closed && !isPaymentDeadlinePassed(booking)
  const start = booking.checkIn || booking.startDate || booking.date
  const end = booking.checkOut || booking.endDate

  return (
    <div className="gd-checkout">
      <Link className="gd-checkout-back" to="/tourist/bookings">
        <ArrowLeft size={16} /> Back to bookings
      </Link>

      <header className="gd-checkout-head">
        <div>
          <span>Secure checkout</span>
          <h1>Complete your booking</h1>
          <p>
            Pay now to secure the request. If the provider rejects a paid
            booking, the applicable amount is refunded through Khalti.
          </p>
        </div>
        <div className="gd-checkout-lock">
          <LockKeyhole size={18} />
          Server verified
        </div>
      </header>

      <div className="gd-checkout-grid">
        <section className="gd-checkout-card">
          <div className="gd-checkout-card-title">
            <ReceiptText size={18} />
            <div>
              <span>{booking.type || 'booking'}</span>
              <h2>{bookingDisplayName(booking)}</h2>
            </div>
          </div>

          <dl className="gd-checkout-details">
            <div>
              <dt>Booking status</dt>
              <dd>{String(booking.status || 'pending').replace(/_/g, ' ')}</dd>
            </div>
            <div>
              <dt>Travel date</dt>
              <dd>
                {formatDate(start)}
                {end ? ` – ${formatDate(end)}` : ''}
              </dd>
            </div>
            <div>
              <dt>Invoice</dt>
              <dd>{booking.invoiceNumber || 'Created after acceptance'}</dd>
            </div>
          </dl>

          <div className="gd-checkout-protection">
            <ShieldCheck size={22} />
            <div>
              <strong>Payment protection</strong>
              <p>
                Khalti confirms the transaction directly with our server. A
                browser redirect alone can never mark this booking paid.
              </p>
            </div>
          </div>
        </section>

        <aside className="gd-checkout-summary">
          <span className="gd-checkout-khalti">Khalti</span>
          <h2>Payment summary</h2>
          <div className="gd-checkout-row">
            <span>Booking subtotal</span>
            <strong>{money(booking.totalAmount)}</strong>
          </div>
          <div className="gd-checkout-row">
            <span>Service fees & taxes</span>
            <strong>Included</strong>
          </div>
          <div className="gd-checkout-total">
            <span>Total to pay</span>
            <strong>{money(booking.totalAmount)}</strong>
          </div>

          <PaymentDeadline booking={booking} />

          {paid ? (
            <div className="gd-checkout-complete">
              <CheckCircle2 size={20} />
              <div>
                <strong>Already paid</strong>
                <span>{money(booking.paidAmount)} verified through Khalti</span>
              </div>
            </div>
          ) : refunded ? (
            <div className="gd-checkout-complete is-refunded">
              <CheckCircle2 size={20} />
              <div>
                <strong>Payment refunded</strong>
                <span>This booking no longer has a balance due.</span>
              </div>
            </div>
          ) : (
            <button
              className="gd-checkout-pay"
              type="button"
              onClick={pay}
              disabled={!canPay || paying}
            >
              <LockKeyhole size={17} />
              {paying ? 'Opening Khalti…' : `Pay ${money(booking.totalAmount)}`}
            </button>
          )}

          <p className="gd-checkout-terms">
            You will continue to Khalti’s secure payment page. By paying, you
            agree to the booking’s cancellation policy.
          </p>
        </aside>
      </div>
    </div>
  )
}
