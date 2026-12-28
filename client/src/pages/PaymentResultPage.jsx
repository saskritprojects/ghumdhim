import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Clock3, XCircle, RefreshCw } from 'lucide-react'
import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import Container from '../components/ui/Container'
import Button from '../components/ui/Button'
import { useAuth } from '../context/AuthContext'
import { checkPaymentAttempt } from '../utils/khaltiPay'

const COPY = {
  success: {
    title: 'Payment successful',
    message: 'Your payment was verified. The host can now deliver this booking.',
    Icon: CheckCircle2,
    tone: 'ok',
  },
  pending: {
    title: 'Payment pending',
    message:
      'The gateway has not confirmed this payment yet. You can refresh the status or return to your bookings.',
    Icon: Clock3,
    tone: 'warn',
  },
  failure: {
    title: 'Payment failed',
    message:
      'The payment could not be completed or verified. You can try again from My Bookings.',
    Icon: XCircle,
    tone: 'bad',
  },
  expired: {
    title: 'Booking cancelled',
    message:
      'This booking was cancelled because payment was not received within 30 minutes. Check My Bookings for any refund.',
    Icon: XCircle,
    tone: 'bad',
  },
  cancelled: {
    title: 'Payment cancelled',
    message: 'No money was collected. You can restart payment whenever you are ready.',
    Icon: XCircle,
    tone: 'bad',
  },
}

const REASONS = {
  payment_expired:
    'This booking was cancelled because payment was not received within 30 minutes. Check My Bookings for any refund.',
  missing_pidx: 'Khalti did not identify the payment session, so nothing was charged.',
  missing_uuid: 'The gateway did not identify the transaction, so nothing was charged.',
  attempt_not_found: 'This payment attempt is no longer active. Start a new payment.',
  booking_not_found: 'The related booking could not be found.',
  invalid_payload: 'The gateway returned an unreadable response.',
  invalid_signature: 'The gateway response could not be verified.',
  amount_mismatch: 'The paid amount did not match the booking total.',
  product_mismatch: 'The payment belonged to a different merchant account.',
  status_check_failed: 'We could not reach the gateway to confirm this payment yet.',
  not_complete: 'The gateway has not completed this transaction yet.',
  payment_failed: 'The gateway reported the transaction as failed.',
  cancelled: 'The payment was cancelled before completion.',
  handler_error: 'Something went wrong while confirming the payment.',
  khalti_user_canceled: 'You cancelled the payment on the Khalti screen.',
  khalti_expired: 'The Khalti payment session expired. Start a new payment.',
  khalti_failed: 'Khalti declined the transaction.',
  khalti_refunded: 'This Khalti payment was refunded.',
}

export default function PaymentResultPage() {
  const [params] = useSearchParams()
  const { token, isAuthenticated } = useAuth()
  const attemptId = params.get('attempt')
  const bookingId = params.get('booking')
  const offerId = params.get('offer')
  const purpose = String(params.get('purpose') || 'booking').toLowerCase()
  const isOfferFee = purpose === 'offer_admin_fee'
  const initial = String(params.get('status') || 'pending').toLowerCase()
  const reason = params.get('reason') || ''

  const [outcome, setOutcome] = useState(
    reason === 'payment_expired'
      ? 'expired'
      : ['success', 'pending', 'failure', 'cancelled'].includes(initial)
      ? initial
      : 'pending'
  )
  const [checking, setChecking] = useState(false)
  const [detail, setDetail] = useState(null)
  const [error, setError] = useState('')

  const reconcile = async () => {
    if (!attemptId || !token) return
    setChecking(true)
    setError('')
    try {
      const data = await checkPaymentAttempt({ attemptId, token })
      setDetail(data)
      if (data.booking?.paymentExpiredAt) setOutcome('expired')
      else if (data.paid) setOutcome('success')
      else if (['failed', 'canceled'].includes(data.attempt?.status)) {
        setOutcome(
          data.attempt?.status === 'canceled' ? 'cancelled' : 'failure'
        )
      } else setOutcome('pending')
    } catch (err) {
      setError(err.message || 'Could not verify payment')
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    if (isAuthenticated && attemptId) reconcile()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attemptId, isAuthenticated, token])

  const meta = isOfferFee
    ? {
        success: {
          title: 'Offer fee paid',
          message:
            'Your administration fee was verified. The room offer is now live for travellers.',
          Icon: CheckCircle2,
          tone: 'ok',
        },
        pending: {
          title: 'Offer fee pending',
          message:
            'Khalti has not confirmed the administration fee yet. Refresh or return to Offers.',
          Icon: Clock3,
          tone: 'warn',
        },
        failure: {
          title: 'Offer fee failed',
          message:
            'The fee was not collected. Your offer stays inactive until you retry payment.',
          Icon: XCircle,
          tone: 'bad',
        },
        cancelled: {
          title: 'Offer fee cancelled',
          message: 'No fee was charged. You can accept & pay again from Offers.',
          Icon: XCircle,
          tone: 'bad',
        },
      }[outcome] || COPY[outcome] || COPY.pending
    : COPY[outcome] || COPY.pending
  const Icon = meta.Icon
  const amount =
    detail?.attempt?.amount ||
    detail?.booking?.paidAmount ||
    detail?.booking?.totalAmount ||
    detail?.offer?.paidFeeAmount ||
    detail?.offer?.adminFee
  const productName =
    detail?.booking?.title ||
    (detail?.offer?.roomName ? `Offer fee · ${detail.offer.roomName}` : '')

  const primaryLink = isOfferFee
    ? offerId
      ? `/hotel/offers?id=${offerId}`
      : '/hotel/offers'
    : '/tourist/bookings'

  return (
    <div className="min-h-screen bg-surface">
      <Navbar />
      <main className="py-gd-10">
        <Container>
          <div className={`gd-pay-result is-${meta.tone}`}>
            <span className="gd-pay-result-icon">
              <Icon className="h-7 w-7" />
            </span>
            <h1>{meta.title}</h1>
            <p>{meta.message}</p>
            {reason ? (
              <p className="gd-pay-result-reason">
                {REASONS[reason] || reason.replace(/_/g, ' ')}
              </p>
            ) : null}
            {productName ? (
              <p className="gd-pay-result-ref">{productName}</p>
            ) : null}
            {amount != null ? (
              <p className="gd-pay-result-amount">
                NPR {Number(amount).toLocaleString()}
              </p>
            ) : null}
            {detail?.attempt?.referenceCode ? (
              <p className="gd-pay-result-ref">
                Reference: {detail.attempt.referenceCode}
              </p>
            ) : null}
            {error ? <p className="gd-pay-result-error">{error}</p> : null}

            <div className="gd-pay-result-actions">
              {attemptId && isAuthenticated ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={reconcile}
                  disabled={checking}
                >
                  <RefreshCw className={`mr-1.5 h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
                  {checking ? 'Checking…' : 'Refresh status'}
                </Button>
              ) : null}
              <Button to={primaryLink}>
                {isOfferFee ? 'Back to offers' : 'My bookings'}
              </Button>
              {!isAuthenticated ? (
                <Button to="/login" variant="outline">
                  Log in to verify
                </Button>
              ) : null}
            </div>
            <p className="gd-pay-result-note">
              Paid with Khalti. We always confirm the result with Khalti's
              server before marking {isOfferFee ? 'an offer' : 'a booking'} paid.
            </p>
            <Link to="/" className="gd-caption text-brand">
              Back to home
            </Link>
          </div>
        </Container>
      </main>
      <Footer />
    </div>
  )
}
