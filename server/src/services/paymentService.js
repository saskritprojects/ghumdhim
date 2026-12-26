import Booking from '../models/Booking.js';
import PaymentAttempt from '../models/PaymentAttempt.js';
import HotelOffer from '../models/HotelOffer.js';
import Notification from '../models/Notification.js';
import {
  createPurchaseOrderId,
  fromPaisa,
  getKhaltiConfig,
  initiateKhaltiPayment,
  isKhaltiPaidStatus,
  isKhaltiPendingStatus,
  lookupKhaltiPayment,
  normalizeCustomerInfo,
} from './khalti.js';
import { generateInvoiceNumber } from '../utils/invoice.js';
import {
  activateOfferAfterFeePayment,
  markOfferPaymentFailed,
} from './offers/offerWorkflow.js';
import { appendOfferHistory } from './offers/offerPricing.js';

const ACTIVE_ATTEMPT = ['initiated', 'booked', 'pending'];

function getClientUrl() {
  const first = String(process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim();
  return first.replace(/\/$/, '') || 'http://localhost:5173';
}

function getServerUrl() {
  return (process.env.SERVER_URL || 'http://localhost:5000').replace(/\/$/, '');
}

function amountsMatch(expected, received) {
  const a = Number(expected);
  const b = Number(received);
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < 0.01;
}

function isPaymentEligibleStatus(status) {
  return ['pending', 'requested', 'accepted', 'confirmed'].includes(
    String(status || '').toLowerCase()
  );
}

export async function findPayableBooking(bookingId, touristId) {
  const booking = await Booking.findById(bookingId);
  if (!booking) return { error: { status: 404, message: 'Booking not found' } };
  if (String(booking.tourist) !== String(touristId)) {
    return { error: { status: 403, message: 'Not your booking' } };
  }
  if (booking.paymentStatus === 'paid') {
    return { error: { status: 400, message: 'Booking is already paid' } };
  }
  if (!isPaymentEligibleStatus(booking.status)) {
    return {
      error: {
        status: 400,
        message: 'This booking is not eligible for payment',
      },
    };
  }
  if (Number(booking.totalAmount) <= 0) {
    return { error: { status: 400, message: 'Nothing to pay for this booking' } };
  }
  return { booking };
}

async function supersedeActiveAttempts(filter) {
  await PaymentAttempt.updateMany(
    { ...filter, status: { $in: ACTIVE_ATTEMPT } },
    {
      $set: {
        status: 'canceled',
        gatewayStatus: 'SUPERSEDED',
        completedAt: new Date(),
      },
    }
  );
}

async function markAttemptFailed(booking, attempt, gatewayStatus, rawResponse) {
  const status = String(gatewayStatus || 'FAILED').toLowerCase();
  attempt.status = status.includes('cancel') ? 'canceled' : 'failed';
  attempt.gatewayStatus = gatewayStatus || 'FAILED';
  attempt.rawResponse = rawResponse;
  attempt.completedAt = new Date();
  await attempt.save();

  if (booking && booking.paymentStatus !== 'paid') {
    booking.paymentStatus = 'failed';
    booking.paymentAttempt = attempt._id;
    await booking.save();
  }
}

async function markBookingPaid(booking, attempt, remote) {
  if (booking.paymentStatus === 'paid') {
    return { booking, attempt, alreadyPaid: true };
  }

  const paidAmount = fromPaisa(remote.total_amount);
  attempt.status = 'paid';
  attempt.gatewayStatus = remote.status;
  attempt.referenceCode = remote.transaction_id || '';
  attempt.rawResponse = remote;
  attempt.completedAt = new Date();
  await attempt.save();

  booking.paymentStatus = 'paid';
  booking.paymentMethod = 'khalti';
  booking.paidAmount = paidAmount;
  booking.paidAt = new Date();
  booking.paymentAttempt = attempt._id;
  if (!booking.invoiceNumber) {
    try {
      booking.invoiceNumber = await generateInvoiceNumber();
    } catch {
      // Never block a verified payment on invoice numbering.
    }
  }
  await booking.save();

  try {
    await Notification.notify(booking.tourist, {
      title: 'Payment received',
      message: `NPR ${paidAmount.toLocaleString()} paid for ${booking.title}`,
      type: 'booking',
      link: '/tourist/bookings',
    });
    if (booking.provider) {
      await Notification.notify(booking.provider, {
        title: 'Booking paid',
        message: `${booking.title} is paid via Khalti`,
        type: 'booking',
        link:
          booking.type === 'hotel'
            ? '/hotel/bookings'
            : booking.type === 'guide'
              ? '/guide/bookings'
              : '/provider/bookings',
      });
    }
  } catch {
    // Notification failures must not roll back a verified payment.
  }

  return { booking, attempt, alreadyPaid: false };
}

export async function initiateKhaltiPaymentForBooking(booking, tourist) {
  await supersedeActiveAttempts({
    purpose: 'booking',
    booking: booking._id,
  });
  const purchaseOrderId = createPurchaseOrderId(booking._id);
  const attempt = await PaymentAttempt.create({
    purpose: 'booking',
    booking: booking._id,
    tourist: tourist._id || tourist,
    transactionUuid: purchaseOrderId,
    amount: booking.totalAmount,
    bookingAmount: booking.totalAmount,
    currency: booking.currency || 'NPR',
    flow: 'khalti',
    productCode: getKhaltiConfig().mode,
    status: 'initiated',
  });

  let session;
  try {
    session = await initiateKhaltiPayment({
      amount: booking.totalAmount,
      purchaseOrderId,
      purchaseOrderName: booking.title || 'GhumDhim booking',
      returnUrl: `${getServerUrl()}/api/payments/khalti/return`,
      websiteUrl: getClientUrl(),
      customerInfo: normalizeCustomerInfo(tourist),
    });
  } catch (error) {
    attempt.status = 'failed';
    attempt.gatewayStatus = 'INITIATE_FAILED';
    attempt.rawResponse = error.data || { message: error.message };
    attempt.completedAt = new Date();
    await attempt.save();
    throw error;
  }

  attempt.pidx = session.pidx;
  attempt.paymentUrl = session.payment_url;
  attempt.expiresAt = session.expires_at ? new Date(session.expires_at) : null;
  attempt.status = 'booked';
  attempt.rawResponse = session;
  await attempt.save();

  booking.paymentStatus = 'initiated';
  booking.paymentAttempt = attempt._id;
  await booking.save();

  return { attempt, paymentUrl: attempt.paymentUrl, pidx: attempt.pidx, booking };
}

export async function initiateKhaltiPaymentForOfferFee(offer, hotelOwner) {
  await supersedeActiveAttempts({
    purpose: 'offer_admin_fee',
    offer: offer._id,
  });

  const fee = Number(offer.adminFee || 0);
  if (fee < 10) {
    const error = new Error('Administration fee is invalid');
    error.status = 400;
    throw error;
  }

  const purchaseOrderId = createPurchaseOrderId(offer._id);
  const attempt = await PaymentAttempt.create({
    purpose: 'offer_admin_fee',
    offer: offer._id,
    hotel: offer.hotel,
    payer: hotelOwner._id || hotelOwner,
    transactionUuid: purchaseOrderId,
    amount: fee,
    bookingAmount: 0,
    currency: 'NPR',
    flow: 'khalti',
    productCode: getKhaltiConfig().mode,
    status: 'initiated',
  });

  let session;
  try {
    session = await initiateKhaltiPayment({
      amount: fee,
      purchaseOrderId,
      purchaseOrderName: `Offer fee · ${offer.roomName || 'Room'}`,
      returnUrl: `${getServerUrl()}/api/payments/khalti/return`,
      websiteUrl: getClientUrl(),
      customerInfo: normalizeCustomerInfo(hotelOwner),
    });
  } catch (error) {
    attempt.status = 'failed';
    attempt.gatewayStatus = 'INITIATE_FAILED';
    attempt.rawResponse = error.data || { message: error.message };
    attempt.completedAt = new Date();
    await attempt.save();
    await markOfferPaymentFailed(offer, attempt, 'Could not start Khalti session');
    throw error;
  }

  attempt.pidx = session.pidx;
  attempt.paymentUrl = session.payment_url;
  attempt.expiresAt = session.expires_at ? new Date(session.expires_at) : null;
  attempt.status = 'booked';
  attempt.rawResponse = session;
  await attempt.save();

  offer.paymentAttempt = attempt._id;
  offer.acceptedAt = offer.acceptedAt || new Date();
  if (offer.status === 'payment_failed' || offer.status === 'admin_approved') {
    appendOfferHistory(offer, {
      actor: hotelOwner,
      actorRole: 'hotel',
      toStatus: 'awaiting_hotel_acceptance',
      note: 'Hotel started administration fee payment',
    });
  } else {
    offer.history = Array.isArray(offer.history) ? offer.history : [];
    offer.history.push({
      at: new Date(),
      actor: hotelOwner._id || hotelOwner,
      actorRole: 'hotel',
      fromStatus: offer.status,
      toStatus: offer.status,
      note: 'Hotel started administration fee payment',
      meta: {},
    });
  }
  await offer.save();

  return { attempt, paymentUrl: attempt.paymentUrl, pidx: attempt.pidx, offer };
}

async function evaluateKhaltiAttempt(attempt, booking, rawContext = null) {
  let remote;
  try {
    remote = await lookupKhaltiPayment(attempt.pidx);
  } catch (error) {
    return {
      ok: false,
      reason: 'status_check_failed',
      booking,
      attempt,
      error: error.message,
    };
  }

  const status = remote?.status || '';
  if (isKhaltiPaidStatus(status)) {
    const paid = fromPaisa(remote.total_amount);
    if (!amountsMatch(attempt.amount, paid)) {
      await markAttemptFailed(booking, attempt, 'AMOUNT_MISMATCH', {
        rawContext,
        remote,
      });
      return { ok: false, reason: 'amount_mismatch', booking, attempt, remote };
    }
    const settled = await markBookingPaid(booking, attempt, remote);
    return { ok: true, ...settled, remote };
  }

  if (isKhaltiPendingStatus(status)) {
    attempt.status = 'pending';
    attempt.gatewayStatus = status;
    attempt.rawResponse = { rawContext, remote };
    await attempt.save();
    return { ok: false, reason: 'not_complete', booking, attempt, remote };
  }

  await markAttemptFailed(booking, attempt, status || 'FAILED', {
    rawContext,
    remote,
  });
  return {
    ok: false,
    reason: 'payment_failed',
    booking,
    attempt,
    remote,
    gatewayStatus: status,
  };
}

async function evaluateOfferFeeAttempt(attempt, offer, rawContext = null) {
  let remote;
  try {
    remote = await lookupKhaltiPayment(attempt.pidx);
  } catch (error) {
    return {
      ok: false,
      reason: 'status_check_failed',
      offer,
      attempt,
      error: error.message,
      purpose: 'offer_admin_fee',
    };
  }

  const status = remote?.status || '';
  if (isKhaltiPaidStatus(status)) {
    const paid = fromPaisa(remote.total_amount);
    if (!amountsMatch(attempt.amount, paid)) {
      attempt.status = 'failed';
      attempt.gatewayStatus = 'AMOUNT_MISMATCH';
      attempt.rawResponse = { rawContext, remote };
      attempt.completedAt = new Date();
      await attempt.save();
      await markOfferPaymentFailed(offer, attempt, 'Fee amount mismatch');
      return {
        ok: false,
        reason: 'amount_mismatch',
        offer,
        attempt,
        remote,
        purpose: 'offer_admin_fee',
      };
    }

    if (attempt.status === 'paid' && offer.status === 'active') {
      return {
        ok: true,
        alreadyPaid: true,
        offer,
        attempt,
        remote,
        purpose: 'offer_admin_fee',
      };
    }

    attempt.status = 'paid';
    attempt.gatewayStatus = remote.status;
    attempt.referenceCode = remote.transaction_id || '';
    attempt.rawResponse = remote;
    attempt.completedAt = new Date();
    await attempt.save();

    const activated = await activateOfferAfterFeePayment(offer, attempt, paid);
    return {
      ok: true,
      offer: activated,
      attempt,
      remote,
      purpose: 'offer_admin_fee',
    };
  }

  if (isKhaltiPendingStatus(status)) {
    attempt.status = 'pending';
    attempt.gatewayStatus = status;
    attempt.rawResponse = { rawContext, remote };
    await attempt.save();
    return {
      ok: false,
      reason: 'not_complete',
      offer,
      attempt,
      remote,
      purpose: 'offer_admin_fee',
    };
  }

  attempt.status = String(status || '')
    .toLowerCase()
    .includes('cancel')
    ? 'canceled'
    : 'failed';
  attempt.gatewayStatus = status || 'FAILED';
  attempt.rawResponse = { rawContext, remote };
  attempt.completedAt = new Date();
  await attempt.save();
  await markOfferPaymentFailed(
    offer,
    attempt,
    status ? `Khalti ${status}` : 'Fee payment failed'
  );
  return {
    ok: false,
    reason: 'payment_failed',
    offer,
    attempt,
    remote,
    gatewayStatus: status,
    purpose: 'offer_admin_fee',
  };
}

export async function settleKhaltiReturn(query = {}) {
  const pidx = query.pidx || query.PIDX;
  if (!pidx) return { ok: false, reason: 'missing_pidx' };

  const attempt = await PaymentAttempt.findOne({ pidx, flow: 'khalti' });
  if (!attempt) return { ok: false, reason: 'attempt_not_found' };

  if (attempt.purpose === 'offer_admin_fee') {
    const offer = await HotelOffer.findById(attempt.offer);
    if (!offer) return { ok: false, reason: 'offer_not_found', attempt };
    if (offer.status === 'active' && attempt.status === 'paid') {
      return {
        ok: true,
        alreadyPaid: true,
        offer,
        attempt,
        purpose: 'offer_admin_fee',
      };
    }
    return evaluateOfferFeeAttempt(attempt, offer, query);
  }

  const booking = await Booking.findById(attempt.booking);
  if (!booking) return { ok: false, reason: 'booking_not_found', attempt };
  if (booking.paymentStatus === 'paid') {
    return { ok: true, alreadyPaid: true, booking, attempt, purpose: 'booking' };
  }
  const result = await evaluateKhaltiAttempt(attempt, booking, query);
  return { ...result, purpose: 'booking' };
}

export async function reconcileAttempt(attemptId, actorId = null) {
  const attempt = await PaymentAttempt.findById(attemptId);
  if (!attempt || attempt.flow !== 'khalti') {
    return { error: { status: 404, message: 'Khalti payment attempt not found' } };
  }

  if (attempt.purpose === 'offer_admin_fee') {
    const offer = await HotelOffer.findById(attempt.offer);
    if (!offer) return { error: { status: 404, message: 'Offer not found' } };
    if (actorId && String(offer.owner) !== String(actorId) && String(attempt.payer) !== String(actorId)) {
      return { error: { status: 403, message: 'Not your offer payment' } };
    }
    if (offer.status === 'active' && attempt.status === 'paid') {
      return { offer, attempt, alreadyPaid: true, purpose: 'offer_admin_fee' };
    }
    if (!attempt.pidx) {
      return { error: { status: 400, message: 'Khalti attempt is incomplete' } };
    }
    const result = await evaluateOfferFeeAttempt(attempt, offer);
    return { ...result, paid: Boolean(result.ok) };
  }

  const booking = await Booking.findById(attempt.booking);
  if (!booking) return { error: { status: 404, message: 'Booking not found' } };
  if (actorId && String(booking.tourist) !== String(actorId)) {
    return { error: { status: 403, message: 'Not your booking' } };
  }
  if (booking.paymentStatus === 'paid') {
    return { booking, attempt, alreadyPaid: true, purpose: 'booking' };
  }
  if (!attempt.pidx) {
    return { error: { status: 400, message: 'Khalti attempt is incomplete' } };
  }

  const result = await evaluateKhaltiAttempt(attempt, booking);
  return { ...result, paid: Boolean(result.ok), purpose: 'booking' };
}

export function paymentResultRedirect({
  outcome,
  bookingId,
  attemptId,
  reason = '',
  purpose = 'booking',
  offerId = '',
}) {
  const url = new URL(`${getClientUrl()}/payments/result`);
  if (outcome) url.searchParams.set('status', outcome);
  if (bookingId) url.searchParams.set('booking', String(bookingId));
  if (attemptId) url.searchParams.set('attempt', String(attemptId));
  if (reason) url.searchParams.set('reason', reason);
  if (purpose) url.searchParams.set('purpose', purpose);
  if (offerId) url.searchParams.set('offer', String(offerId));
  return url.toString();
}

export { ACTIVE_ATTEMPT };
