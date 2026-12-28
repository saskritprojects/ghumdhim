const PAYABLE_BOOKING_STATUS = ['pending', 'requested', 'accepted', 'confirmed']

function money(value) {
  return `NPR ${Number(value || 0).toLocaleString()}`
}

export function paymentState(booking) {
  return String(booking?.paymentStatus || 'unpaid').toLowerCase()
}

export function refundState(booking) {
  return String(booking?.refundStatus || 'none').toLowerCase()
}

export function isPaymentDeadlinePassed(booking) {
  if (!booking) return false
  if (booking.paymentExpiredAt) return true
  if (['paid', 'refunded'].includes(paymentState(booking))) return false
  return Boolean(
    booking.paymentDeadline &&
      new Date(booking.paymentDeadline).getTime() <= Date.now()
  )
}

export function canPayBooking(booking) {
  const pay = paymentState(booking)
  if (pay === 'paid' || pay === 'refunded') return false
  if (isPaymentDeadlinePassed(booking)) return false
  return PAYABLE_BOOKING_STATUS.includes(
    String(booking?.status || '').toLowerCase()
  )
}

/** Human label for the money side of a booking. */
export function paymentLabel(booking) {
  const pay = paymentState(booking)
  if (pay === 'refunded') {
    return refundState(booking) === 'pending'
      ? 'Refund in progress'
      : 'Payment refunded'
  }
  if (pay === 'paid') {
    return refundState(booking) === 'pending'
      ? 'Paid · refund in progress'
      : 'Paid via Khalti'
  }
  if (pay === 'initiated') return 'Payment started'
  if (pay === 'failed') return 'Payment failed — retry'
  if (canPayBooking(booking)) return 'Awaiting Khalti payment'
  return 'Unpaid'
}

/** Compact label for chips in provider and admin lists. */
export function paymentChipLabel(booking) {
  const pay = paymentState(booking)
  if (pay === 'refunded') {
    return refundState(booking) === 'pending' ? 'Refunding' : 'Refunded'
  }
  if (pay === 'paid') {
    return refundState(booking) === 'pending' ? 'Refund due' : 'Paid'
  }
  if (pay === 'initiated') return 'Awaiting payment'
  if (pay === 'failed') return 'Payment failed'
  return 'Unpaid'
}

/** Badge tone shared by tourist, provider and admin views. */
export function paymentTone(booking) {
  const pay = paymentState(booking)
  if (pay === 'paid') return 'paid'
  if (pay === 'refunded') return 'refunded'
  if (pay === 'failed') return 'failed'
  if (pay === 'initiated') return 'initiated'
  return 'unpaid'
}

/**
 * Sentence describing where a refund stands, or null when refunds are not
 * part of this booking's story.
 */
export function refundNote(booking) {
  const amount = Number(booking?.refundAmount || 0)
  const refund = refundState(booking)
  if (refund === 'processed') {
    return `Refunded ${money(amount || booking?.paidAmount)} to your Khalti account`
  }
  if (refund === 'pending') {
    return amount > 0
      ? `Refund of ${money(amount)} is being processed`
      : 'Refund is being processed'
  }
  if (refund === 'not_applicable' && paymentState(booking) === 'paid') {
    return 'No refund applies under the cancellation policy'
  }
  return null
}

/** Refund wording for admin/provider tables. */
export function refundLabel(booking) {
  const refund = refundState(booking)
  if (refund === 'processed') return 'Refunded'
  if (refund === 'pending') return 'Processing'
  if (refund === 'not_applicable') return 'Not eligible'
  return 'No refund'
}

/**
 * An invoice exists once money has moved, even for older bookings that were
 * paid before invoice numbers were issued at payment time.
 */
export function hasInvoice(booking) {
  return ['paid', 'refunded'].includes(paymentState(booking))
}

export function invoiceLabel(booking) {
  if (booking?.invoiceNumber) return booking.invoiceNumber
  return hasInvoice(booking) ? 'Invoice ready' : 'Invoice pending'
}
