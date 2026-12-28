import Booking from '../models/Booking.js';
import PaymentAttempt from '../models/PaymentAttempt.js';
import { expireUnpaidBookings } from '../services/booking/paymentExpiry.js';
import { reconcileAttempt } from '../services/paymentService.js';

async function refundUnreportedLatePayments() {
  const since = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const bookings = await Booking.find({
    paymentExpiredAt: { $gte: since },
    paymentStatus: { $nin: ['paid', 'refunded'] },
  })
    .select('_id')
    .lean();
  if (!bookings.length) return;

  const attempts = await PaymentAttempt.find({
    purpose: 'booking',
    booking: { $in: bookings.map((b) => b._id) },
    flow: 'khalti',
    pidx: { $nin: ['', null] },
  }).select('_id');

  for (const attempt of attempts) {
    try {
      await reconcileAttempt(attempt._id);
    } catch (error) {
      console.warn('[bookings] late payment check failed:', error.message);
    }
  }
}

export function startBookingPaymentExpiryJob() {
  const tick = async () => {
    try {
      const count = await expireUnpaidBookings();
      if (count > 0) {
        console.log(`[bookings] cancelled ${count} unpaid booking(s) after payment deadline`);
      }
    } catch (error) {
      console.warn('[bookings] payment expiry sweep failed:', error.message);
    }
  };

  let checkingLate = false;
  const lateTick = async () => {
    if (checkingLate) return;
    checkingLate = true;
    try {
      await refundUnreportedLatePayments();
    } catch (error) {
      console.warn('[bookings] late payment sweep failed:', error.message);
    } finally {
      checkingLate = false;
    }
  };

  tick();
  setInterval(tick, 10_000);
  setInterval(lateTick, 5 * 60_000);
  console.log('[bookings] unpaid booking expiry sweep every 10 sec');
}
