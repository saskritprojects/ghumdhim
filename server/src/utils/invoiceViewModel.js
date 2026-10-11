function money(value) {
  return `NPR ${Number(value || 0).toLocaleString('en-US')}`;
}

function formatDate(value, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

function bookingDates(booking) {
  const start = booking.checkIn || booking.startDate || booking.date;
  const end = booking.checkOut || booking.endDate;
  if (!start && !end) return 'Dates pending';
  if (!end || String(start).slice(0, 10) === String(end).slice(0, 10)) {
    return formatDate(start || end);
  }
  return `${formatDate(start)} – ${formatDate(end)}`;
}

function party(booking) {
  if (booking.type === 'hotel') return `${booking.guests || 1} guest(s)`;
  if (booking.type === 'activity') {
    return `${booking.participants || 1} participant(s)`;
  }
  return `${booking.travellers || 1} traveller(s)`;
}

function serviceName(booking) {
  return (
    booking.title ||
    booking.hotel?.name ||
    booking.guide?.name ||
    booking.activity?.name ||
    booking.package?.name ||
    'Travel booking'
  );
}

/**
 * Shared invoice presentation model for HTML page and PDFKit output.
 */
export function buildInvoiceViewModel(booking) {
  const refunded = booking.paymentStatus === 'refunded';
  const paid = booking.paymentStatus === 'paid';
  const settled = paid || refunded;
  const refundPending = booking.refundStatus === 'pending';
  const refundAmount = Number(booking.refundAmount || booking.paidAmount || 0);
  const chargedAmount = Number(booking.paidAmount || booking.totalAmount || 0);
  const totalAmount = Number(booking.totalAmount || 0);

  const stateTone = refunded ? 'refunded' : paid ? 'paid' : 'unpaid';
  const stateTitle = refunded
    ? refundPending
      ? 'Refund in progress'
      : 'Refunded'
    : paid
      ? refundPending
        ? 'Paid · refund in progress'
        : 'Paid in full'
      : 'Payment due';

  const stateDetail = refunded
    ? refundPending
      ? `Refund of ${money(refundAmount)} is being returned to your Khalti account`
      : `${money(refundAmount)} returned via Khalti${
          booking.refundedAt ? ` · ${formatDate(booking.refundedAt, true)}` : ''
        }`
    : paid
      ? `Verified via Khalti${booking.paidAt ? ` · ${formatDate(booking.paidAt, true)}` : ''}`
      : 'Complete payment securely with Khalti';

  const totalLabel = refunded
    ? 'Amount refunded'
    : paid
      ? 'Amount paid'
      : 'Amount due';

  const totalValue = refunded
    ? refundAmount
    : paid
      ? booking.paidAmount
      : booking.totalAmount;

  const balanceDue = refunded
    ? Math.max(0, chargedAmount - refundAmount)
    : Math.max(0, totalAmount - chargedAmount);

  const issuedAt = booking.paidAt || booking.confirmedAt || booking.createdAt;
  const name = serviceName(booking);
  const dates = bookingDates(booking);
  const invoiceNumber =
    booking.invoiceNumber ||
    (settled
      ? `BOOKING-${String(booking._id || '').slice(-8)}`
      : 'Invoice pending');

  const snapshot = booking.priceSnapshot || null;
  const hasOfferSnapshot =
    snapshot &&
    Number(snapshot.discountPercentage || 0) > 0 &&
    Number(snapshot.originalNightly || 0) >
      Number(snapshot.chargedNightly || 0);

  return {
    invoiceNumber,
    brandTagline: 'Plan · Explore · Experience Nepal',
    documentTitle: 'Tax invoice',
    issuedAt,
    issuedLabel: `Issued ${formatDate(issuedAt)}`,
    serviceName: name,
    dates,
    party: party(booking),
    typeLabel: String(booking.type || 'booking'),
    statusLabel: String(booking.status || 'pending').replace(/_/g, ' '),
    touristName: booking.tourist?.name || 'Traveller',
    touristEmail: booking.tourist?.email || '—',
    touristPhone: booking.tourist?.phone || '',
    refunded,
    paid,
    settled,
    refundPending,
    refundAmount,
    chargedAmount,
    totalAmount,
    stateTone,
    stateTitle,
    stateDetail,
    totalLabel,
    totalValue,
    balanceDue,
    money,
    formatDate,
    priceSnapshot: snapshot,
    hasOfferSnapshot,
    offerLine: hasOfferSnapshot
      ? `${snapshot.discountPercentage}% off · was ${money(
          snapshot.originalNightly
        )}/night · charged ${money(snapshot.chargedNightly)}/night × ${
          snapshot.nights || 1
        }`
      : '',
    footerThankYou: 'Thank you for travelling with GhumDhim.',
    footerNote:
      'Payment status is verified server-side with Khalti before this invoice is marked paid.',
  };
}

export { money, formatDate, bookingDates, party, serviceName };
