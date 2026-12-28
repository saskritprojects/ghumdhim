import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'
import './paymentDeadline.css'

const refreshedDeadlines = new Set()

export function PaymentWindowNotice() {
  const { t } = useLanguage()
  return (
    <p className="gd-paytime">
      <Clock size={15} aria-hidden="true" />
      <span>
        {t(
          'Pay within 30 minutes after sending your booking request. Unpaid bookings are cancelled automatically, even if the provider has accepted them.'
        )}
      </span>
    </p>
  )
}

export default function PaymentDeadline({ booking, provider = false }) {
  const { t, tNumber } = useLanguage()
  const [now, setNow] = useState(() => Date.now())
  const deadline = booking?.paymentDeadline
    ? new Date(booking.paymentDeadline).getTime()
    : 0
  const active = Boolean(
    deadline &&
      !booking?.paymentExpiredAt &&
      !['paid', 'refunded'].includes(booking?.paymentStatus) &&
      !['cancelled', 'rejected', 'completed'].includes(booking?.status) &&
      Number(booking?.totalAmount) > 0
  )

  const bookingId = booking?._id || booking?.id

  useEffect(() => {
    if (!active) return undefined
    const tick = () => {
      const current = Date.now()
      setNow(current)
      if (current >= deadline) {
        clearInterval(interval)
        const key = `${bookingId}:${deadline}`
        if (!refreshedDeadlines.has(key)) {
          refreshedDeadlines.add(key)
          setTimeout(() => {
            window.dispatchEvent(new Event('gd:bookings-updated'))
          }, 1000)
          setTimeout(() => {
            window.dispatchEvent(new Event('gd:bookings-updated'))
          }, 11000)
        }
      }
    }
    const interval = setInterval(tick, 1000)
    tick()
    return () => clearInterval(interval)
  }, [active, deadline, bookingId])

  if (booking?.paymentExpiredAt) {
    return (
      <p className="gd-paytime is-expired">
        <Clock size={15} aria-hidden="true" />
        <span>
          {t(
            'This booking was cancelled because payment was not received within 30 minutes.'
          )}
        </span>
      </p>
    )
  }
  if (!active) return null

  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000))
  if (seconds === 0) {
    return (
      <p className="gd-paytime is-expired">
        <Clock size={15} aria-hidden="true" />
        <span>{t('Payment time has expired.')}</span>
      </p>
    )
  }

  const time = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(
    seconds % 60
  ).padStart(2, '0')}`

  return (
    <p className="gd-paytime">
      <Clock size={15} aria-hidden="true" />
      <span>
        {provider
          ? t('Tourist payment time remaining')
          : t('Time remaining to pay')}
        : <strong>{tNumber(time)}</strong>
        {' · '}
        {t('Cancelled automatically if unpaid')}
      </span>
    </p>
  )
}
