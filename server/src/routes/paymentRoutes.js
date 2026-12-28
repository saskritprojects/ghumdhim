import { Router } from 'express';
import { requireAuth, loadUser, requireRole, requireActiveAccount } from '../utils/auth.js';
import PaymentAttempt from '../models/PaymentAttempt.js';
import Booking from '../models/Booking.js';
import { expireUnpaidBookings } from '../services/booking/paymentExpiry.js';
import {
  findPayableBooking,
  initiateKhaltiPaymentForBooking,
  paymentResultRedirect,
  reconcileAttempt,
  settleKhaltiReturn,
} from '../services/paymentService.js';

const router = Router();

router.use(async (req, res, next) => {
  if (req.path === '/khalti/return') return next();
  try {
    await expireUnpaidBookings();
  } catch (error) {
    console.warn('[payments] expiry check failed:', error.message);
  }
  next();
});

/**
 * POST /api/payments/khalti/initiate
 * Body: { bookingId }
 */
router.post(
  '/khalti/initiate',
  requireAuth,
  loadUser,
  requireRole('tourist'),
  requireActiveAccount,
  async (req, res) => {
    try {
      const bookingId = req.body?.bookingId || req.body?.booking;
      if (!bookingId) {
        return res.status(400).json({ message: 'bookingId is required' });
      }

      const found = await findPayableBooking(bookingId, req.user._id);
      if (found.error) {
        return res.status(found.error.status).json({ message: found.error.message });
      }

      const result = await initiateKhaltiPaymentForBooking(found.booking, req.user);
      return res.json({
        gateway: 'khalti',
        purpose: 'booking',
        attemptId: result.attempt._id,
        paymentUrl: result.paymentUrl,
        pidx: result.pidx,
        amount: result.attempt.amount,
        booking: result.booking,
      });
    } catch (error) {
      console.error('Khalti initiate failed:', error.message || error);
      res.status(error.status || 500).json({
        message: error.message || 'Could not start Khalti payment',
        details: error.data || undefined,
      });
    }
  }
);

/** Public Khalti return_url handler. Query is a hint; lookup decides. */
router.get('/khalti/return', async (req, res) => {
  try {
    const settled = await settleKhaltiReturn(req.query || {});
    if (settled.purpose === 'offer_admin_fee') {
      if (settled.ok) {
        return res.redirect(
          paymentResultRedirect({
            outcome: 'success',
            attemptId: settled.attempt?._id,
            purpose: 'offer_admin_fee',
            offerId: settled.offer?._id,
          })
        );
      }
      const pendingReasons = ['not_complete', 'status_check_failed'];
      const gateway = String(settled.gatewayStatus || '')
        .toLowerCase()
        .replace(/\s+/g, '_');
      return res.redirect(
        paymentResultRedirect({
          outcome: pendingReasons.includes(settled.reason)
            ? 'pending'
            : gateway === 'user_canceled'
              ? 'cancelled'
              : 'failure',
          attemptId: settled.attempt?._id,
          purpose: 'offer_admin_fee',
          offerId: settled.offer?._id,
          reason: gateway ? `khalti_${gateway}` : settled.reason || 'payment_failed',
        })
      );
    }

    if (settled.ok) {
      return res.redirect(
        paymentResultRedirect({
          outcome: 'success',
          bookingId: settled.booking?._id,
          attemptId: settled.attempt?._id,
          purpose: 'booking',
        })
      );
    }

    const pendingReasons = ['not_complete', 'status_check_failed'];
    const gateway = String(settled.gatewayStatus || '')
      .toLowerCase()
      .replace(/\s+/g, '_');
    return res.redirect(
      paymentResultRedirect({
        outcome: pendingReasons.includes(settled.reason)
          ? 'pending'
          : gateway === 'user_canceled'
            ? 'cancelled'
            : 'failure',
        bookingId: settled.booking?._id,
        attemptId: settled.attempt?._id,
        purpose: 'booking',
        reason: gateway ? `khalti_${gateway}` : settled.reason || 'payment_failed',
      })
    );
  } catch (error) {
    console.error('Khalti return handler failed:', error);
    return res.redirect(
      paymentResultRedirect({ outcome: 'failure', reason: 'handler_error' })
    );
  }
});

/**
 * GET /api/payments/status?attemptId=...
 */
async function handleAttemptStatus(req, res) {
  try {
    const attemptId = req.query.attemptId || req.query.attempt;
    if (!attemptId) {
      return res.status(400).json({ message: 'attemptId is required' });
    }
    const attempt = await PaymentAttempt.findById(attemptId).lean();
    if (!attempt) {
      return res.status(404).json({ message: 'Payment attempt not found' });
    }

    let actorId = null;
    if (attempt.purpose === 'offer_admin_fee') {
      if (req.user.role === 'hotel') actorId = req.user._id;
      else if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Not allowed' });
      }
    } else if (req.user.role === 'tourist') {
      actorId = req.user._id;
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Not allowed' });
    }

    const result = await reconcileAttempt(attemptId, actorId);
    if (result.error) {
      return res.status(result.error.status).json({ message: result.error.message });
    }
    res.json({
      paid: Boolean(result.paid || result.alreadyPaid),
      purpose: result.purpose || attempt.purpose || 'booking',
      booking: result.booking || null,
      offer: result.offer || null,
      attempt: result.attempt,
      remote: result.remote || null,
    });
  } catch (error) {
    console.error('Payment status failed:', error);
    res.status(500).json({ message: error.message || 'Could not check payment status' });
  }
}

router.get('/status', requireAuth, loadUser, handleAttemptStatus);

router.get('/mine', requireAuth, loadUser, requireRole('tourist'), async (req, res) => {
  try {
    const status = String(req.query.status || '').toLowerCase();
    const filter = { tourist: req.user._id };
    if (status && status !== 'all') filter.paymentStatus = status;

    const bookings = await Booking.find(filter)
      .populate('hotel', 'name slug')
      .populate('guide', 'name slug')
      .populate('activity', 'name slug')
      .populate('package', 'name slug')
      .sort({ updatedAt: -1 })
      .lean();

    const bookingIds = bookings.map((b) => b._id);
    const attempts = bookingIds.length
      ? await PaymentAttempt.find({
          purpose: 'booking',
          booking: { $in: bookingIds },
        })
          .sort({ createdAt: -1 })
          .lean()
      : [];

    const attemptsByBooking = new Map();
    for (const attempt of attempts) {
      const key = String(attempt.booking);
      if (!attemptsByBooking.has(key)) attemptsByBooking.set(key, []);
      attemptsByBooking.get(key).push(attempt);
    }

    const items = bookings.map((booking) => ({
      ...booking,
      attempts: attemptsByBooking.get(String(booking._id)) || [],
    }));

    const all = await Booking.find({ tourist: req.user._id })
      .select('paymentStatus paidAmount refundStatus refundAmount')
      .lean();
    const summary = {
      total: all.length,
      unpaid: all.filter((b) => b.paymentStatus === 'unpaid').length,
      initiated: all.filter((b) => b.paymentStatus === 'initiated').length,
      paid: all.filter((b) => b.paymentStatus === 'paid').length,
      failed: all.filter((b) => b.paymentStatus === 'failed').length,
      refunded: all.filter((b) => b.paymentStatus === 'refunded').length,
      refundPending: all.filter((b) => b.refundStatus === 'pending').length,
      totalPaid: all
        .filter((b) => b.paymentStatus === 'paid' || b.paymentStatus === 'refunded')
        .reduce((sum, b) => sum + Number(b.paidAmount || 0), 0),
    };

    res.json({ items, summary });
  } catch (error) {
    console.error('Payment ledger failed:', error);
    res.status(500).json({ message: error.message || 'Could not load payments' });
  }
});

router.get(
  '/khalti/booking/:bookingId',
  requireAuth,
  loadUser,
  requireRole('tourist'),
  async (req, res) => {
    try {
      const booking = await Booking.findById(req.params.bookingId);
      if (!booking) return res.status(404).json({ message: 'Booking not found' });
      if (String(booking.tourist) !== String(req.user._id)) {
        return res.status(403).json({ message: 'Not your booking' });
      }
      let attempt = null;
      if (booking.paymentAttempt) {
        attempt = await PaymentAttempt.findById(booking.paymentAttempt);
      }
      if (
        attempt &&
        booking.paymentStatus !== 'paid' &&
        ['initiated', 'booked', 'pending'].includes(attempt.status)
      ) {
        const reconciled = await reconcileAttempt(attempt._id, req.user._id);
        return res.json({
          booking: reconciled.booking || booking,
          attempt: reconciled.attempt || attempt,
          paid: Boolean(reconciled.paid || reconciled.alreadyPaid),
        });
      }
      res.json({
        booking,
        attempt,
        paid: booking.paymentStatus === 'paid',
      });
    } catch (error) {
      res.status(500).json({ message: error.message || 'Could not load payment' });
    }
  }
);

export default router;
