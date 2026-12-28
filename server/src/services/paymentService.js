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
  refundKhaltiPayment,
} from './khalti.js';
import User from '../models/User.js';
import {
  PAYMENT_EXPIRED_MESSAGE,
  bookingProviderLink,
  expireBookingIfOverdue,
  isPaymentOverdue,
} from './booking/paymentExpiry.js';
import { generateInvoiceNumber } from '../utils/invoice.js';
import { sendBookingEmail } from '../utils/mailer.js';
import { escapeHtml } from '../utils/ticketHelpers.js';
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
  if (isPaymentOverdue(booking)) {
    await expireBookingIfOverdue(booking._id);
    return { error: { status: 409, message: PAYMENT_EXPIRED_MESSAGE } };
  }
  if (booking.paymentExpiredAt) {
    return { error: { status: 409, message: PAYMENT_EXPIRED_MESSAGE } };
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

  if (booking?.paymentDeadline) {
    await Booking.updateOne(
      {
        _id: booking._id,
        paymentExpiredAt: null,
        paymentStatus: { $nin: ['paid', 'refunded'] },
      },
      { $set: { paymentStatus: 'failed', paymentAttempt: attempt._id } }
    );
    return;
  }
  if (booking && booking.paymentStatus !== 'paid') {
    booking.paymentStatus = 'failed';
    booking.paymentAttempt = attempt._id;
    await booking.save();
  }
}

function withTimeout(promise, ms = 8000) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('Khalti status check timed out')), ms);
    }),
  ]).finally(() => clearTimeout(timer));
}

async function refundLatePayment(booking, attempt, remote) {
  const paidAmount = fromPaisa(remote.total_amount);
  const claimed = await Booking.findOneAndUpdate(
    {
      _id: booking._id,
      paymentExpiredAt: { $ne: null },
      paymentStatus: { $nin: ['paid', 'refunded'] },
    },
    {
      $set: {
        paymentStatus: 'paid',
        paymentMethod: 'khalti',
        paidAmount,
        paidAt: new Date(),
        paymentAttempt: attempt._id,
        refundAmount: paidAmount,
        refundStatus: 'pending',
      },
    },
    { new: true }
  );

  if (!claimed) {
    const current = await Booking.findById(booking._id);
    return { booking: current, attempt, alreadyPaid: true, expired: true };
  }

  let updated = claimed;
  try {
    if (!attempt.referenceCode) {
      throw new Error('Khalti transaction reference is missing');
    }
    const tourist = await User.findById(booking.tourist).select('phone').lean();
    const response = await refundKhaltiPayment({
      transactionId: attempt.referenceCode,
      amount: null,
      mobile: tourist?.phone || '',
    });
    attempt.gatewayStatus = 'REFUNDED';
    attempt.rawResponse = {
      payment: remote,
      refund: response,
      refundAmount: paidAmount,
    };
    await attempt.save();
    updated = await Booking.findByIdAndUpdate(
      booking._id,
      {
        $set: {
          refundStatus: 'processed',
          paymentStatus: 'refunded',
          refundedAt: new Date(),
        },
      },
      { new: true }
    );
  } catch (error) {
    console.error('Late payment refund failed:', error.message);
  }

  try {
    await Notification.notify(booking.tourist, {
      title: 'Payment received after booking expired',
      message: `${booking.title} was cancelled because the 30-minute payment time expired. ${
        updated.refundStatus === 'processed'
          ? `NPR ${paidAmount.toLocaleString()} was refunded through Khalti.`
          : `A refund of NPR ${paidAmount.toLocaleString()} is pending.`
      }`,
      type: 'refund',
      link: '/tourist/bookings',
    });
  } catch {
    // The payment and refund state are already stored.
  }

  return { booking: updated, attempt, alreadyPaid: false, expired: true };
}

async function notifyPaymentReceived(booking, paidAmount) {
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
        link: bookingProviderLink(booking),
      });
    }
  } catch {
    // Notification failures must not roll back a verified payment.
  }

  try {
    const baseUrl = getClientUrl();
    const safeTitle = escapeHtml(booking.title || 'Your booking');
    const invoiceLine = booking.invoiceNumber
      ? `<p>Invoice number: <strong>${escapeHtml(booking.invoiceNumber)}</strong></p>`
      : '';
    const [tourist, provider] = await Promise.all([
      User.findById(booking.tourist).select('name email').lean(),
      booking.provider
        ? User.findById(booking.provider).select('name email').lean()
        : Promise.resolve(null),
    ]);
    if (tourist?.email) {
      await sendBookingEmail({
        to: tourist.email,
        name: tourist.name,
        subject: `Payment received — ${booking.title || 'GhumDhim'}`,
        headline: 'Payment received',
        detailsHtml: `<p>Your payment of <strong>NPR ${Number(paidAmount || 0).toLocaleString()}</strong> via Khalti for <strong>${safeTitle}</strong> has been received.</p>
          ${invoiceLine}
          <p>Booking status: <strong>${escapeHtml(String(booking.status || 'pending').replace(/_/g, ' '))}</strong></p>
          <p style="margin-top:16px;"><a href="${escapeHtml(`${baseUrl}/tourist/bookings`)}" style="display:inline-block;background:#4c7733;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold;">View in My Bookings</a></p>`,
      });
    }
    if (provider?.email) {
      await sendBookingEmail({
        to: provider.email,
        name: provider.name,
        subject: `Booking paid — ${booking.title || 'GhumDhim'}`,
        headline: 'Booking payment received',
        detailsHtml: `<p><strong>${safeTitle}</strong> has been paid via Khalti (<strong>NPR ${Number(paidAmount || 0).toLocaleString()}</strong>).</p>
          ${invoiceLine}
          <p style="margin-top:16px;"><a href="${escapeHtml(`${baseUrl}${bookingProviderLink(booking)}`)}" style="display:inline-block;background:#4c7733;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold;">View Booking</a></p>`,
      });
    }
  } catch (err) {
    console.warn('Payment confirmation email skipped:', err.message);
  }
}

async function markBookingPaid(booking, attempt, remote) {
  if (booking.paymentStatus === 'paid') {
    return { booking, attempt, alreadyPaid: true };
  }

  const paidAmount = fromPaisa(remote.total_amount);

  if (booking.paymentDeadline) {
    const current = await Booking.findById(booking._id);
    if (!current) throw new Error('Booking not found');
    if (
      current.paymentExpiredAt &&
      ['paid', 'refunded'].includes(current.paymentStatus)
    ) {
      return { booking: current, attempt, alreadyPaid: true, expired: true };
    }
    if (current.paymentStatus === 'paid') {
      return { booking: current, attempt, alreadyPaid: true };
    }

    attempt.status = 'paid';
    attempt.gatewayStatus = remote.status;
    attempt.referenceCode = remote.transaction_id || '';
    attempt.rawResponse = remote;
    attempt.completedAt = new Date();
    await attempt.save();

    if (current.paymentExpiredAt) {
      return refundLatePayment(current, attempt, remote);
    }

    let invoiceNumber = current.invoiceNumber;
    if (!invoiceNumber) {
      try {
        invoiceNumber = await generateInvoiceNumber();
      } catch {
        // Never block a verified payment on invoice numbering.
      }
    }

    // A payment verified before cancellation is retained. Once the booking has
    // expired, the atomic condition fails and the late payment is refunded.
    const paidBooking = await Booking.findOneAndUpdate(
      {
        _id: current._id,
        paymentExpiredAt: null,
        paymentStatus: { $nin: ['paid', 'refunded'] },
      },
      {
        $set: {
          paymentStatus: 'paid',
          paymentMethod: 'khalti',
          paidAmount,
          paidAt: new Date(),
          paymentAttempt: attempt._id,
          invoiceNumber: invoiceNumber || '',
        },
      },
      { new: true }
    );

    if (!paidBooking) {
      const latest = await Booking.findById(current._id);
      if (latest?.paymentStatus === 'paid' || latest?.paymentStatus === 'refunded') {
        return {
          booking: latest,
          attempt,
          alreadyPaid: true,
          expired: Boolean(latest.paymentExpiredAt),
        };
      }
      if (latest?.paymentExpiredAt) {
        return refundLatePayment(latest, attempt, remote);
      }
      throw new Error('Booking not found');
    }

    await notifyPaymentReceived(paidBooking, paidAmount);
    return { booking: paidBooking, attempt, alreadyPaid: false };
  }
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

  await notifyPaymentReceived(booking, paidAmount);

  return { booking, attempt, alreadyPaid: false };
}

function cleanBookingProductName(booking) {
  const raw = String(booking?.title || booking?.roomName || '').trim();
  const stripped = raw.replace(
    /^(Hotel|Tour Guide|Activity Provider Package|Activity Provider)\s*·\s*/i,
    ''
  );
  return stripped.trim() || raw || 'GhumDhim booking';
}

export async function initiateKhaltiPaymentForBooking(booking, tourist) {
  await supersedeActiveAttempts({
    purpose: 'booking',
    booking: booking._id,
  });
  const productName = cleanBookingProductName(booking);
  const purchaseOrderId = createPurchaseOrderId(booking._id, productName);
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
      purchaseOrderName: productName,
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

  if (booking.paymentDeadline) {
    const updated = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        paymentExpiredAt: null,
        paymentDeadline: { $gt: new Date() },
        status: { $in: ['pending', 'requested', 'accepted', 'confirmed'] },
        paymentStatus: { $nin: ['paid', 'refunded'] },
      },
      { $set: { paymentStatus: 'initiated', paymentAttempt: attempt._id } },
      { new: true }
    );
    if (!updated) {
      await expireBookingIfOverdue(booking._id);
      const current = await Booking.findById(booking._id);
      const error = new Error(
        current?.paymentExpiredAt
          ? PAYMENT_EXPIRED_MESSAGE
          : 'This booking is not eligible for payment'
      );
      error.status = 409;
      throw error;
    }
    return {
      attempt,
      paymentUrl: attempt.paymentUrl,
      pidx: attempt.pidx,
      booking: updated,
    };
  }

  booking.paymentStatus = 'initiated';
  booking.paymentAttempt = attempt._id;
  await booking.save();

  return { attempt, paymentUrl: attempt.paymentUrl, pidx: attempt.pidx, booking };
}

export async function reconcileBookingBeforeExpiry(booking, attempts) {
  const results = await Promise.allSettled(
    attempts.map(async (attempt) => ({
      attempt,
      remote: await withTimeout(lookupKhaltiPayment(attempt.pidx)),
    }))
  );
  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    const { attempt, remote } = result.value;
    if (
      isKhaltiPaidStatus(remote?.status) &&
      amountsMatch(attempt.amount, fromPaisa(remote.total_amount))
    ) {
      const current = await Booking.findById(booking._id);
      if (current) await markBookingPaid(current, attempt, remote);
      return;
    }
  }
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

  const productName = `Offer fee · ${offer.roomName || 'Room'}`;
  const purchaseOrderId = createPurchaseOrderId(offer._id, productName);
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
      purchaseOrderName: productName,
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
  if (
    booking?.paymentExpiredAt &&
    ['paid', 'refunded'].includes(booking.paymentStatus) &&
    String(booking.paymentAttempt || '') === String(attempt._id)
  ) {
    return {
      ok: false,
      reason: 'payment_expired',
      booking,
      attempt,
      expired: true,
    };
  }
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
    if (settled.expired) {
      return { ok: false, ...settled, remote, reason: 'payment_expired' };
    }
    return { ok: true, ...settled, remote };
  }

  if (isKhaltiPendingStatus(status)) {
    if (booking?.paymentExpiredAt) {
      return {
        ok: false,
        reason: 'payment_expired',
        booking,
        attempt,
        remote,
        expired: true,
      };
    }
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
  if (
    booking.paymentExpiredAt &&
    ['paid', 'refunded'].includes(booking.paymentStatus)
  ) {
    return {
      ok: false,
      reason: 'payment_expired',
      expired: true,
      booking,
      attempt,
      purpose: 'booking',
    };
  }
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
  if (
    booking.paymentExpiredAt &&
    ['paid', 'refunded'].includes(booking.paymentStatus)
  ) {
    return {
      booking,
      attempt,
      paid: false,
      expired: true,
      reason: 'payment_expired',
      purpose: 'booking',
    };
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
