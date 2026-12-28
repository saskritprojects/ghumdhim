import Booking from '../../models/Booking.js';
import PaymentAttempt from '../../models/PaymentAttempt.js';
import Notification from '../../models/Notification.js';
import { emitToUser } from '../../utils/realtime.js';
import { emitToAdmins } from '../../utils/adminNotify.js';

export const PAYMENT_EXPIRED_MESSAGE =
  'This booking was cancelled because payment was not received within 30 minutes.';

const CLOSED = ['cancelled', 'rejected', 'completed'];
const UNPAID = { $nin: ['paid', 'refunded'] };
const inFlight = new Map();

export function isPaymentOverdue(booking, now = new Date()) {
  return Boolean(
    booking?.paymentDeadline &&
      new Date(booking.paymentDeadline).getTime() <= now.getTime() &&
      !['paid', 'refunded'].includes(booking.paymentStatus) &&
      !CLOSED.includes(booking.status) &&
      Number(booking.totalAmount) > 0
  );
}

function dueFilter(now = new Date()) {
  return {
    paymentDeadline: { $ne: null, $lte: now },
    paymentStatus: UNPAID,
    status: { $nin: CLOSED },
    totalAmount: { $gt: 0 },
  };
}

export function bookingProviderLink(booking) {
  if (booking.type === 'hotel') return '/hotel/bookings';
  if (booking.type === 'guide') return '/guide/bookings';
  return '/provider/bookings';
}

async function expireOne(id) {
  let booking = await Booking.findById(id);
  if (!booking || !isPaymentOverdue(booking)) return { cancelled: false, booking };

  const attempts = await PaymentAttempt.find({
    purpose: 'booking',
    booking: booking._id,
    flow: 'khalti',
    pidx: { $nin: ['', null] },
  }).sort({ createdAt: -1 });

  if (attempts.length) {
    const { reconcileBookingBeforeExpiry } = await import('../paymentService.js');
    await reconcileBookingBeforeExpiry(booking, attempts);
    booking = await Booking.findById(id);
    if (!booking || !isPaymentOverdue(booking)) {
      return { cancelled: false, booking };
    }
  }

  const now = new Date();
  const cancelled = await Booking.findOneAndUpdate(
    { _id: id, ...dueFilter(now) },
    {
      $set: {
        status: 'cancelled',
        paymentExpiredAt: now,
        cancellationReason: PAYMENT_EXPIRED_MESSAGE,
        refundAmount: 0,
        refundStatus: 'not_applicable',
      },
    },
    { new: true }
  );
  if (!cancelled) {
    return { cancelled: false, booking: await Booking.findById(id) };
  }

  try {
    await PaymentAttempt.updateMany(
      {
        purpose: 'booking',
        booking: cancelled._id,
        status: { $in: ['initiated', 'booked', 'pending'] },
      },
      { $set: { status: 'expired', completedAt: now } }
    );

    const payload = {
      title: 'Booking cancelled — payment time expired',
      message: `${cancelled.title} was automatically cancelled because payment was not received within 30 minutes of the booking request.`,
      type: 'booking',
      meta: { bookingId: String(cancelled._id), reason: 'payment_expired' },
    };
    const jobs = [
      Notification.notify(cancelled.tourist, {
        ...payload,
        link: '/tourist/bookings',
      }),
    ];
    if (cancelled.provider) {
      jobs.push(
        Notification.notify(cancelled.provider, {
          ...payload,
          link: bookingProviderLink(cancelled),
        })
      );
    }
    await Promise.allSettled(jobs);
  } catch (error) {
    console.warn('[bookings] expiry notification failed:', error.message);
  }

  const event = {
    type: 'booking',
    bookingId: String(cancelled._id),
    status: 'cancelled',
  };
  emitToUser(cancelled.tourist, 'sidebar:update', event);
  emitToUser(cancelled.provider, 'sidebar:update', event);
  await emitToAdmins('sidebar:update', event).catch(() => {});

  return { cancelled: true, booking: cancelled };
}

export function expireBookingIfOverdue(id) {
  const key = String(id);
  if (inFlight.has(key)) return inFlight.get(key);
  const task = expireOne(id).finally(() => inFlight.delete(key));
  inFlight.set(key, task);
  return task;
}

let sweeping = null;

export function expireUnpaidBookings() {
  if (sweeping) return sweeping;
  sweeping = (async () => {
    const due = await Booking.find(dueFilter()).select('_id').lean();
    let count = 0;
    // Process in small batches so a slow gateway does not block every booking.
    for (let i = 0; i < due.length; i += 10) {
      const results = await Promise.allSettled(
        due.slice(i, i + 10).map((item) => expireBookingIfOverdue(item._id))
      );
      for (const result of results) {
        if (result.status === 'fulfilled' && result.value.cancelled) count += 1;
        if (result.status === 'rejected') {
          console.warn('[bookings] expiry failed:', result.reason?.message);
        }
      }
    }
    return count;
  })().finally(() => {
    sweeping = null;
  });
  return sweeping;
}
