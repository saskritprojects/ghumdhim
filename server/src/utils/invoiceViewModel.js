import { bookingDisplayName, bookingTypeLabel } from './bookingDisplayName.js';

function money(value) {
  return `NPR ${Number(value || 0).toLocaleString('en-US')}`;
}

function plainAmount(value) {
  return Number(value || 0).toLocaleString('en-US');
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
  return bookingDisplayName(booking);
}

function invoiceKindTitle(type) {
  if (type === 'hotel') return 'Hotel Booking Invoice';
  if (type === 'guide') return 'Tour Guide Booking Invoice';
  if (type === 'activity') return 'Activity Provider Booking Invoice';
  if (type === 'package') return 'Activity Provider Package Invoice';
  return 'Booking Invoice';
}

function listingLabel(booking) {
  if (booking.type === 'hotel') return booking.hotel?.name || booking.title || 'Hotel';
  if (booking.type === 'guide') return booking.guide?.name || booking.title || 'Tour Guide';
  if (booking.type === 'activity') {
    return booking.activity?.name || booking.title || 'Activity';
  }
  if (booking.type === 'package') {
    return booking.package?.name || booking.title || 'Package';
  }
  return booking.title || 'Booking';
}

function bookingDetailRows(booking) {
  if (booking.type === 'hotel') {
    return [
      ['Hotel', listingLabel(booking)],
      ['Room Type', booking.roomName || '—'],
      ['Check In', formatDate(booking.checkIn)],
      ['Check Out', formatDate(booking.checkOut)],
      ['Guests', `${booking.guests || 1} Guest(s)`],
    ];
  }
  if (booking.type === 'guide') {
    return [
      ['Tour Guide', listingLabel(booking)],
      ['Start Date', formatDate(booking.startDate || booking.date)],
      ['End Date', formatDate(booking.endDate || booking.startDate || booking.date)],
      ['Travellers', `${booking.travellers || 1} Traveller(s)`],
    ];
  }
  if (booking.type === 'activity') {
    return [
      ['Activity Provider', listingLabel(booking)],
      ['Date', formatDate(booking.date || booking.startDate)],
      ['Participants', `${booking.participants || 1} Participant(s)`],
    ];
  }
  return [
    ['Package', listingLabel(booking)],
    ['Start Date', formatDate(booking.startDate || booking.date)],
    ['End Date', formatDate(booking.endDate || booking.startDate || booking.date)],
    ['Travellers', `${booking.travellers || 1} Traveller(s)`],
  ];
}

function lineDescription(booking) {
  if (booking.type === 'hotel') {
    const room = booking.roomName ? ` – ${booking.roomName}` : '';
    return `Hotel - ${listingLabel(booking)}${room}`;
  }
  if (booking.type === 'guide') return `Tour Guide - ${listingLabel(booking)}`;
  if (booking.type === 'activity') {
    return `Activity Provider - ${listingLabel(booking)}`;
  }
  if (booking.type === 'package') {
    return `Activity Provider Package - ${listingLabel(booking)}`;
  }
  return listingLabel(booking);
}

function nightsCount(booking) {
  const snapNights = Number(booking.priceSnapshot?.nights);
  if (snapNights > 0) return snapNights;
  if (booking.checkIn && booking.checkOut) {
    const start = new Date(booking.checkIn);
    const end = new Date(booking.checkOut);
    const days = Math.round((end.getTime() - start.getTime()) / 86400000);
    if (days > 0) return days;
  }
  if (booking.startDate && booking.endDate) {
    const start = new Date(booking.startDate);
    const end = new Date(booking.endDate);
    const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    if (days > 0) return days;
  }
  return 1;
}

function lineQty(booking) {
  if (booking.type === 'hotel') return nightsCount(booking);
  if (booking.type === 'guide') return nightsCount(booking);
  if (booking.type === 'activity') return Math.max(1, Number(booking.participants) || 1);
  if (booking.type === 'package') return Math.max(1, Number(booking.travellers) || 1);
  return 1;
}

function unitPriceValue(booking, qty) {
  if (booking.type === 'hotel' && Number(booking.priceSnapshot?.chargedNightly) > 0) {
    return Number(booking.priceSnapshot.chargedNightly);
  }
  const total = Number(booking.totalAmount || 0);
  const count = Math.max(1, Number(qty) || 1);
  return total / count;
}

function paymentStatusLabel(booking) {
  const payment = String(booking.paymentStatus || 'unpaid').toLowerCase();
  if (payment === 'refunded') return 'Refunded';
  if (payment === 'paid') return 'Paid';
  if (payment === 'initiated') return 'Payment started';
  if (payment === 'failed') return 'Payment failed';
  return 'Unpaid';
}

function paymentMethodLabel(booking) {
  const payment = String(booking.paymentStatus || 'unpaid').toLowerCase();
  if (!['paid', 'refunded'].includes(payment)) return '—';
  const method = String(booking.paymentMethod || '').toLowerCase();
  if (method === 'khalti') return 'Khalti';
  return method ? method : '—';
}

function invoiceTerms(booking) {
  const policy = booking.policySnapshot || {};
  const terms = ['This invoice is valid for the booking mentioned above.'];
  const freeHours = Number(policy.freeCancellationHours);
  if (freeHours > 0) {
    terms.push(
      `Free cancellation is available until ${freeHours} hours before the start date.`
    );
  }
  const cutoff = Number(policy.nonRefundableWithinHours);
  if (cutoff > 0) {
    terms.push(`No refund applies within ${cutoff} hours of the start date.`);
  }
  if (policy.notes) terms.push(String(policy.notes));
  terms.push('No refund will be provided for no-shows.');
  return terms;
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

  const issuedAt = booking.paidAt || booking.refundedAt || booking.createdAt;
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

  const paymentLabel = paymentStatusLabel(booking);

  return {
    invoiceNumber,
    brandTagline: 'Plan · Explore · Experience Nepal',
    documentTitle: 'INVOICE',
    invoiceKindTitle: invoiceKindTitle(booking.type),
    issuedAt,
    issuedLabel: formatDate(issuedAt),
    serviceName: name,
    dates,
    party: party(booking),
    typeLabel: bookingTypeLabel(booking.type),
    statusLabel: String(booking.status || 'pending').replace(/_/g, ' '),
    touristName: booking.tourist?.name || 'Traveller',
    touristEmail: booking.tourist?.email || '—',
    touristPhone: booking.tourist?.phone || '',
    guestRows: [
      ['Name', booking.tourist?.name || 'Traveller'],
      ['Email', booking.tourist?.email || '—'],
      ...(booking.tourist?.phone ? [['Phone', booking.tourist.phone]] : []),
    ],
    bookingRows: bookingDetailRows(booking),
    lineDescription: lineDescription(booking),
    lineQty: lineQty(booking),
    unitPrice: unitPriceValue(booking, lineQty(booking)),
    unitPriceLabel: plainAmount(unitPriceValue(booking, lineQty(booking))),
    amountLabel: plainAmount(totalAmount),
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
    paymentStatusLabel: paymentLabel,
    paymentStatusTone:
      paymentLabel === 'Paid'
        ? 'paid'
        : paymentLabel === 'Refunded'
          ? 'refunded'
          : 'unpaid',
    paymentMethodLabel: paymentMethodLabel(booking),
    paymentDateLabel: formatDate(booking.paidAt || booking.refundedAt),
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
    thankYouTitle: 'Thank you for choosing GhumDhim!',
    thankYouNote:
      booking.type === 'hotel'
        ? 'We hope you have a pleasant stay with us.'
        : 'We hope you have a pleasant trip with us.',
    supportPhone: '021-012345',
    supportEmail: 'hello@ghumdhim.com',
    terms: invoiceTerms(booking),
    footerThankYou: 'Thank you for travelling with GhumDhim.',
    footerNote: 'This is a system generated invoice.',
  };
}

export { money, formatDate, bookingDates, party, serviceName, plainAmount };
