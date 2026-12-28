import { Router } from 'express';
import Booking, { PAYMENT_WINDOW_MS } from '../models/Booking.js';
import {
  PAYMENT_EXPIRED_MESSAGE,
  expireBookingIfOverdue,
  expireUnpaidBookings,
} from '../services/booking/paymentExpiry.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Package from '../models/Package.js';
import Notification from '../models/Notification.js';
import PaymentAttempt from '../models/PaymentAttempt.js';
import User from '../models/User.js';
import { requireAuth, loadUser, requireRole, blockWritesIfSuspended } from '../utils/auth.js';
import { toPolicySnapshot, calculateRefund } from '../services/booking/refund.js';
import {
  isRoomAvailable,
  isGuideAvailable,
  isActivityAvailable,
  isPackageAvailable,
  activityTimeSlots,
} from '../services/booking/availability.js';
import { normalizeTimeSlot } from '../utils/activitySlots.js';
import { nightsBetween, hoursUntil } from '../services/booking/dates.js';
import { generateInvoiceNumber } from '../utils/invoice.js';
import { sendBookingEmail } from '../utils/mailer.js';
import { getClientUrl } from '../utils/tokens.js';
import { escapeHtml } from '../utils/ticketHelpers.js';
import { emitToAdmins } from '../utils/adminNotify.js';
import { refundKhaltiPayment } from '../services/khalti.js';
import { streamBookingInvoice } from '../services/pdfDocuments.js';
import { publicHotelFilter } from '../utils/listingFilter.js';
import { bookingDisplayName } from '../utils/bookingDisplayName.js';

const router = Router();
router.use(requireAuth, loadUser, blockWritesIfSuspended);
router.use(async (req, res, next) => {
  try {
    await expireUnpaidBookings();
  } catch (error) {
    console.warn('[bookings] expiry check failed:', error.message);
  }
  next();
});

const HOTEL_CONFIRM = ['confirmed', 'checked_in', 'completed'];
const GUIDE_CONFIRM = ['accepted', 'upcoming', 'ongoing', 'completed'];

async function notifyBoth(touristId, providerId, payload) {
  const jobs = [Notification.notify(touristId, payload)];
  if (providerId) {
    jobs.push(
      Notification.notify(providerId, {
        ...payload,
        link: payload.providerLink || payload.link,
      })
    );
  }
  await Promise.all(jobs);
}

async function refundPaidBooking(booking, refundAmount) {
  const amount = Number(refundAmount || 0);
  if (!['paid', 'refunded'].includes(booking.paymentStatus) || amount <= 0) {
    return { processed: false, reason: 'No refundable payment' };
  }

  const attempt = await PaymentAttempt.findById(booking.paymentAttempt);
  if (!attempt?.referenceCode || attempt.flow !== 'khalti') {
    throw new Error('Khalti transaction reference is missing');
  }

  const tourist = await User.findById(booking.tourist).select('phone').lean();
  const paidAmount = Number(booking.paidAmount || booking.totalAmount);
  const fullRefund = amount >= paidAmount;
  const response = await refundKhaltiPayment({
    transactionId: attempt.referenceCode,
    amount: fullRefund ? null : amount,
    mobile: tourist?.phone || '',
  });

  attempt.gatewayStatus = fullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED';
  attempt.rawResponse = {
    payment: attempt.rawResponse,
    refund: response,
    refundAmount: amount,
  };
  await attempt.save();

  booking.refundStatus = 'processed';
  booking.paymentStatus = 'refunded';
  booking.refundAmount = amount;
  booking.refundedAt = new Date();
  return { processed: true, response, fullRefund };
}

function providerBookingsLink(bookingType) {
  if (bookingType === 'hotel') return '/hotel/bookings';
  if (bookingType === 'activity') return '/provider/bookings';
  if (bookingType === 'guide') return '/guide/bookings';
  return '/tourist/bookings';
}

function formatEmailDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function bookingDatesHtml(booking) {
  if (booking.type === 'guide' && booking.startDate) {
    const start = formatEmailDate(booking.startDate);
    const end = formatEmailDate(booking.endDate || booking.startDate);
    const parts = [];
    if (start) {
      parts.push(
        `<p>Dates: <strong>${escapeHtml(start)}${end && end !== start ? ` to ${escapeHtml(end)}` : ''}</strong></p>`
      );
    }
    if (booking.meetingPoint) {
      parts.push(
        `<p>Meeting point: <strong>${escapeHtml(booking.meetingPoint)}</strong></p>`
      );
    }
    return parts.join('\n');
  }
  if (booking.type === 'hotel' && booking.checkIn) {
    const checkIn = formatEmailDate(booking.checkIn);
    const checkOut = formatEmailDate(booking.checkOut);
    if (checkIn) {
      return `<p>Stay: <strong>${escapeHtml(checkIn)}${checkOut ? ` to ${escapeHtml(checkOut)}` : ''}</strong></p>`;
    }
  }
  if (booking.type === 'activity' && booking.date) {
    const date = formatEmailDate(booking.date);
    if (date) {
      return `<p>Date: <strong>${escapeHtml(date)}${booking.timeSlot ? ` · ${escapeHtml(booking.timeSlot)}` : ''}</strong></p>`;
    }
  }
  if (booking.type === 'package' && booking.startDate) {
    const start = formatEmailDate(booking.startDate);
    if (start) {
      return `<p>Start date: <strong>${escapeHtml(start)}</strong></p>`;
    }
  }
  return '';
}

async function emailBookingParties(booking, headline, detailsHtml, options = {}) {
  try {
    const tourist = await User.findById(booking.tourist);
    const provider = booking.provider
      ? await User.findById(booking.provider)
      : null;
    const baseUrl = getClientUrl();
    const touristLink = `${baseUrl}/tourist/bookings`;
    const providerLink = `${baseUrl}${providerBookingsLink(booking.type)}`;
    const subject = options.subject || `${headline} — GhumDhim`;

    if (tourist?.email) {
      await sendBookingEmail({
        to: tourist.email,
        name: tourist.name,
        subject,
        headline,
        detailsHtml: `${detailsHtml}<p style="margin-top:16px;"><a href="${escapeHtml(touristLink)}" style="display:inline-block;background:#4c7733;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold;">View in My Bookings</a></p>`,
      });
    }
    if (provider?.email) {
      await sendBookingEmail({
        to: provider.email,
        name: provider.name,
        subject,
        headline,
        detailsHtml: `${detailsHtml}<p style="margin-top:16px;"><a href="${escapeHtml(providerLink)}" style="display:inline-block;background:#4c7733;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold;">View Booking</a></p>`,
      });
    }
  } catch (err) {
    console.warn('Booking email skipped:', err.message);
  }
}

router.post('/availability', requireAuth, loadUser, async (req, res) => {
  try {
    const { type } = req.body;
    if (type === 'hotel') {
      const hotel = await Hotel.findOne(
        await publicHotelFilter({ _id: req.body.hotelId })
      );
      if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
      const existing = await Booking.find({
        type: 'hotel',
        hotel: hotel._id,
        status: { $nin: ['rejected', 'cancelled'] },
      });
      const result = isRoomAvailable(
        hotel,
        req.body.roomId,
        req.body.checkIn,
        req.body.checkOut,
        existing
      );
      return res.json(result);
    }
    if (type === 'guide') {
      const guide = await Guide.findById(req.body.guideId);
      if (!guide) return res.status(404).json({ message: 'Guide not found' });
      const existing = await Booking.find({
        type: 'guide',
        guide: guide._id,
        status: { $nin: ['rejected', 'cancelled'] },
      });
      return res.json(
        isGuideAvailable(guide, req.body.startDate, req.body.endDate, existing)
      );
    }
    if (type === 'activity') {
      const activity = await Activity.findById(req.body.activityId);
      if (!activity) return res.status(404).json({ message: 'Activity not found' });
      const existing = await Booking.find({
        type: 'activity',
        activity: activity._id,
        status: { $nin: ['rejected', 'cancelled'] },
      });
      return res.json(
        isActivityAvailable(
          activity,
          req.body.date,
          Number(req.body.participants) || 1,
          existing,
          normalizeTimeSlot(req.body.timeSlot)
        )
      );
    }
    return res.status(400).json({ message: 'Invalid type' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Availability check failed' });
  }
});

router.post('/', requireAuth, loadUser, requireRole('tourist'), async (req, res) => {
  try {
    const { type } = req.body;
    let booking;

    if (type === 'hotel') {
      const hotel = await Hotel.findOne(
        await publicHotelFilter({ _id: req.body.hotelId })
      );
      if (!hotel) {
        return res.status(404).json({ message: 'Hotel not found' });
      }
      const existing = await Booking.find({
        type: 'hotel',
        hotel: hotel._id,
        status: { $nin: ['rejected', 'cancelled'] },
      });
      const avail = isRoomAvailable(
        hotel,
        req.body.roomId,
        req.body.checkIn,
        req.body.checkOut,
        existing
      );
      if (!avail.ok) return res.status(409).json({ message: avail.reason });

      const nights = nightsBetween(req.body.checkIn, req.body.checkOut);
      const { resolveActiveOfferForRoom, buildPriceSnapshot, publicOfferPricing } =
        await import('../services/offers/offerPricing.js');
      const activeOffer = await resolveActiveOfferForRoom(
        hotel._id,
        avail.room._id
      );
      const pricing = publicOfferPricing(avail.room, activeOffer);
      const chargedNightly =
        pricing.effectivePrice ||
        avail.room.pricePerNight ||
        hotel.pricePerNight;
      const amount = chargedNightly * nights;
      const priceSnapshot = buildPriceSnapshot({
        originalNightly: pricing.originalPrice || chargedNightly,
        chargedNightly,
        discountPercentage: pricing.discountPercentage || 0,
        offerId: pricing.offerId,
        offerTill: pricing.offerTill,
        nights,
      });

      booking = await Booking.create({
        tourist: req.user._id,
        provider: hotel.owner,
        type: 'hotel',
        status: 'pending',
        hotel: hotel._id,
        roomId: avail.room._id,
        roomName: avail.room.name,
        checkIn: req.body.checkIn,
        checkOut: req.body.checkOut,
        guests: Number(req.body.guests) || 1,
        totalAmount: amount,
        priceSnapshot,
        title: `Hotel · ${hotel.name} — ${avail.room.name}`,
        destinationLabel: hotel.destination,
        notes: req.body.notes || '',
      });

      if (hotel.owner) {
        await Notification.notify(hotel.owner, {
          title: 'New hotel booking request',
          message: `${req.user.name} requested ${avail.room.name}`,
          type: 'booking',
          link: '/hotel/bookings',
        });
        // Email best-effort
        // provider email loaded lazily if needed
      }
    } else if (type === 'guide') {
      const guide = await Guide.findById(req.body.guideId);
      if (!guide) return res.status(404).json({ message: 'Guide not found' });
      const existing = await Booking.find({
        type: 'guide',
        guide: guide._id,
        status: { $nin: ['rejected', 'cancelled'] },
      });
      const avail = isGuideAvailable(
        guide,
        req.body.startDate,
        req.body.endDate,
        existing
      );
      if (!avail.ok) return res.status(409).json({ message: avail.reason });

      const days = Math.max(
        1,
        nightsBetween(req.body.startDate, new Date(new Date(req.body.endDate).getTime() + 86400000))
      );
      if (!(Number(guide.dailyRate) > 0)) {
        return res.status(400).json({
          message: 'This guide has not published a daily rate yet',
        });
      }
      const amount = Number(guide.dailyRate) * days;

      booking = await Booking.create({
        tourist: req.user._id,
        provider: guide.owner,
        type: 'guide',
        status: 'pending',
        guide: guide._id,
        startDate: req.body.startDate,
        endDate: req.body.endDate,
        meetingPoint: req.body.meetingPoint || guide.meetingPointDefault || '',
        totalAmount: amount,
        title: `Tour Guide · ${guide.name}`,
        destinationLabel: guide.location,
        notes: req.body.notes || '',
      });

      if (guide.owner) {
        await Notification.notify(guide.owner, {
          title: 'New guide booking request',
          message: `${req.user.name} requested your services`,
          type: 'booking',
          link: '/guide/bookings',
        });
      }
    } else if (type === 'activity') {
      const activity = await Activity.findById(req.body.activityId);
      if (!activity) return res.status(404).json({ message: 'Activity not found' });
      const participants = Number(req.body.participants) || 1;
      const existing = await Booking.find({
        type: 'activity',
        activity: activity._id,
        status: { $nin: ['rejected', 'cancelled'] },
      });
      const timeSlot = normalizeTimeSlot(req.body.timeSlot);
      if (activityTimeSlots(activity).length && !timeSlot) {
        return res.status(400).json({ message: 'Choose a time slot' });
      }
      const avail = isActivityAvailable(
        activity,
        req.body.date,
        participants,
        existing,
        timeSlot
      );
      if (!avail.ok) return res.status(409).json({ message: avail.reason });

      booking = await Booking.create({
        tourist: req.user._id,
        provider: activity.owner,
        type: 'activity',
        status: 'pending',
        activity: activity._id,
        date: req.body.date,
        timeSlot,
        participants,
        totalAmount: activity.price * participants,
        title: `Activity Provider · ${activity.name}`,
        destinationLabel: activity.destination,
        notes: req.body.notes || '',
      });

      if (activity.owner) {
        await Notification.notify(activity.owner, {
          title: 'New activity booking',
          message: `${req.user.name} booked ${activity.name}`,
          type: 'booking',
          link: '/provider/bookings',
        });
      }
    } else if (type === 'package') {
      const pkg = await Package.findById(req.body.packageId);
      if (!pkg) return res.status(404).json({ message: 'Package not found' });
      if (pkg.listingStatus && pkg.listingStatus !== 'approved') {
        return res.status(409).json({
          message: 'Package is not currently available for booking',
        });
      }
      if (pkg.owner) {
        const owner = await User.findById(pkg.owner).select('verificationStatus');
        if (['suspended', 'rejected'].includes(owner?.verificationStatus)) {
          return res.status(409).json({
            message: 'Package is not currently available for booking',
          });
        }
      }
      const travellers = Number(req.body.travellers) || 1;
      const existingPackages = await Booking.find({
        type: 'package',
        package: pkg._id,
        status: { $nin: ['rejected', 'cancelled'] },
      });
      const packageAvail = isPackageAvailable(
        pkg,
        req.body.startDate,
        travellers,
        existingPackages
      );
      if (!packageAvail.ok) {
        return res.status(409).json({ message: packageAvail.reason });
      }
      booking = await Booking.create({
        tourist: req.user._id,
        provider: pkg.owner,
        type: 'package',
        status: 'pending',
        package: pkg._id,
        startDate: req.body.startDate,
        travellers,
        totalAmount: pkg.price * travellers,
        title: `Activity Provider Package · ${pkg.name}`,
        destinationLabel: pkg.destination,
        notes: req.body.notes || '',
      });

      if (pkg.owner) {
        await Notification.notify(pkg.owner, {
          title: 'New package booking',
          message: `${req.user.name} booked ${pkg.name}`,
          type: 'booking',
          link: '/provider/bookings',
        });
      }
    } else {
      return res.status(400).json({ message: 'Invalid booking type' });
    }

    const paymentMessage = booking.paymentDeadline
      ? ' Pay within 30 minutes, or the booking will be cancelled automatically.'
      : '';
    await Notification.notify(req.user._id, {
      title: 'Booking request sent',
      message: `Your request for ${booking.title} is pending confirmation.${paymentMessage}`,
      type: 'booking',
      link: '/tourist/bookings',
    });
    await emitToAdmins('sidebar:update', { type: 'booking' }).catch(() => {});

    res.status(201).json({
      message: paymentMessage
        ? `Booking request created.${paymentMessage}`
        : 'Booking request created',
      booking,
    });
  } catch (error) {
    console.error('Create booking failed:', error);
    res.status(500).json({ message: error.message || 'Could not create booking' });
  }
});

router.get('/', requireAuth, loadUser, async (req, res) => {
  try {
    const filter =
      req.user.role === 'tourist'
        ? { tourist: req.user._id }
        : req.user.role === 'admin'
          ? {}
          : { provider: req.user._id };
    const items = await Booking.find(filter)
      .populate('hotel', 'name slug image destination')
      .populate('guide', 'name slug image location')
      .populate('activity', 'name slug image destination timeSlots maxParticipants')
      .populate('package', 'name slug image destination')
      .populate('tourist', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ items });
  } catch {
    res.status(500).json({ message: 'Could not load bookings' });
  }
});

router.get('/mine', requireAuth, loadUser, async (req, res) => {
  try {
    const filter =
      req.user.role === 'tourist'
        ? { tourist: req.user._id }
        : { provider: req.user._id };
    const items = await Booking.find(filter)
      .populate('hotel', 'name slug image destination')
      .populate('guide', 'name slug image location')
      .populate('activity', 'name slug image destination timeSlots maxParticipants')
      .populate('package', 'name slug image destination')
      .populate('tourist', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ items });
  } catch {
    res.status(500).json({ message: 'Could not load bookings' });
  }
});

router.get('/provider', requireAuth, loadUser, async (req, res) => {
  try {
    const items = await Booking.find({ provider: req.user._id })
      .populate('hotel', 'name slug image destination')
      .populate('guide', 'name slug image location')
      .populate('activity', 'name slug image destination timeSlots maxParticipants')
      .populate('package', 'name slug image destination')
      .populate('tourist', 'name email phone')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ items });
  } catch {
    res.status(500).json({ message: 'Could not load bookings' });
  }
});

router.get('/:id/invoice.pdf', requireAuth, loadUser, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('hotel')
      .populate('guide')
      .populate('activity')
      .populate('package')
      .populate('tourist', 'name email phone')
      .lean();
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    const uid = String(req.user._id);
    if (
      String(booking.tourist?._id || booking.tourist) !== uid &&
      String(booking.provider) !== uid &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    if (!['paid', 'refunded'].includes(String(booking.paymentStatus || ''))) {
      return res.status(400).json({
        message: 'Invoice is available after payment',
      });
    }
    if (!booking.invoiceNumber) {
      const live = await Booking.findById(booking._id);
      if (live && !live.invoiceNumber) {
        live.invoiceNumber = await generateInvoiceNumber();
        await live.save();
        booking.invoiceNumber = live.invoiceNumber;
      }
    }
    streamBookingInvoice(res, booking);
  } catch (error) {
    console.error('Invoice PDF failed:', error.message);
    if (!res.headersSent) {
      res.status(500).json({ message: 'Could not generate invoice PDF' });
    }
  }
});

router.get('/:id', requireAuth, loadUser, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('hotel')
      .populate('guide')
      .populate('activity')
      .populate('package')
      .populate('tourist', 'name email phone')
      .lean();
    if (!booking) return res.status(404).json({ message: 'Not found' });
    const uid = String(req.user._id);
    if (
      String(booking.tourist?._id || booking.tourist) !== uid &&
      String(booking.provider) !== uid &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    res.json({ booking });
  } catch {
    res.status(500).json({ message: 'Could not load booking' });
  }
});

async function loadOwnedBooking(req, res) {
  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    res.status(404).json({ message: 'Booking not found' });
    return null;
  }
  const uid = String(req.user._id);
  const isProvider = String(booking.provider) === uid;
  const isTourist = String(booking.tourist) === uid;
  const isAdmin = req.user.role === 'admin';
  if (!isProvider && !isTourist && !isAdmin) {
    res.status(403).json({ message: 'Forbidden' });
    return null;
  }
  return { booking, isProvider, isTourist, isAdmin };
}

async function saveAcceptance(booking, status) {
  if (!booking.paymentDeadline) {
    booking.status = status;
    booking.confirmedAt = new Date();
    await booking.save();
    return;
  }

  const now = new Date();
  const accepted = await Booking.findOneAndUpdate(
    {
      _id: booking._id,
      status: 'pending',
      paymentExpiredAt: null,
      $or: [
        { paymentDeadline: { $gt: now } },
        { paymentStatus: 'paid' },
      ],
    },
    {
      $set: {
        status,
        confirmedAt: now,
        policySnapshot: booking.policySnapshot,
      },
    },
    { new: true }
  );

  if (!accepted) {
    const result = await expireBookingIfOverdue(booking._id);
    const error = new Error(
      result.booking?.paymentExpiredAt
        ? PAYMENT_EXPIRED_MESSAGE
        : 'Booking is not pending'
    );
    error.status = 409;
    throw error;
  }
  booking.set(accepted.toObject());
  // The atomic update already persisted these fields.
  booking.unmarkModified('status');
  booking.unmarkModified('confirmedAt');
  booking.unmarkModified('policySnapshot');
}

router.post('/:id/accept', requireAuth, loadUser, async (req, res) => {
  try {
    const ctx = await loadOwnedBooking(req, res);
    if (!ctx) return;
    const { booking, isProvider, isAdmin } = ctx;
    if (!isProvider) {
      return res.status(403).json({ message: 'Only the provider can accept' });
    }
    if (booking.paymentExpiredAt) {
      return res.status(409).json({ message: PAYMENT_EXPIRED_MESSAGE });
    }
    if (booking.status !== 'pending') {
      return res.status(400).json({ message: 'Booking is not pending' });
    }

    // Re-check availability before confirm
    if (booking.type === 'hotel') {
      const hotel = await Hotel.findById(booking.hotel);
      const existing = await Booking.find({
        type: 'hotel',
        hotel: booking.hotel,
        _id: { $ne: booking._id },
        status: { $nin: ['rejected', 'cancelled'] },
      });
      const avail = isRoomAvailable(
        hotel,
        booking.roomId,
        booking.checkIn,
        booking.checkOut,
        existing
      );
      if (!avail.ok) {
        return res.status(409).json({
          message: `Cannot confirm: ${avail.reason}`,
        });
      }
      booking.policySnapshot = toPolicySnapshot(hotel.cancellationPolicy);
    } else if (booking.type === 'guide') {
      const guide = await Guide.findById(booking.guide);
      const existing = await Booking.find({
        type: 'guide',
        guide: booking.guide,
        _id: { $ne: booking._id },
        status: { $nin: ['rejected', 'cancelled'] },
      });
      const avail = isGuideAvailable(
        guide,
        booking.startDate,
        booking.endDate,
        existing
      );
      if (!avail.ok) {
        return res.status(409).json({ message: `Cannot confirm: ${avail.reason}` });
      }
      booking.policySnapshot = toPolicySnapshot(guide.cancellationPolicy);
      await saveAcceptance(booking, 'accepted');
      await notifyBoth(booking.tourist, booking.provider, {
        title: 'Guide booking accepted',
        message: `${booking.title} was accepted.`,
        type: 'booking',
        link: '/tourist/bookings',
        providerLink: '/guide/bookings',
      });
      await emailBookingParties(
        booking,
        'Guide booking accepted',
        `<p><strong>${escapeHtml(booking.title)}</strong> has been accepted.</p>
         ${bookingDatesHtml(booking)}
         <p>${
           booking.paymentStatus === 'paid'
             ? 'Your payment has been received. You can view your invoice in My Bookings.'
             : 'Complete payment to receive the invoice.'
         }</p>
         <p>Total: <strong>NPR ${Number(booking.totalAmount || 0).toLocaleString()}</strong></p>`
      );
      await emitToAdmins('sidebar:update', { type: 'booking' }).catch(() => {});
      return res.json({ message: 'Booking accepted', booking });
    } else if (booking.type === 'activity') {
      const activity = await Activity.findById(booking.activity);
      const existing = await Booking.find({
        type: 'activity',
        activity: booking.activity,
        _id: { $ne: booking._id },
        status: { $nin: ['rejected', 'cancelled'] },
      });
      const avail = isActivityAvailable(
        activity,
        booking.date,
        booking.participants,
        existing,
        booking.timeSlot
      );
      if (!avail.ok) {
        return res.status(409).json({ message: `Cannot confirm: ${avail.reason}` });
      }
      booking.policySnapshot = toPolicySnapshot(activity?.cancellationPolicy);
    } else if (booking.type === 'package') {
      const pkg = await Package.findById(booking.package);
      const existing = await Booking.find({
        type: 'package',
        package: booking.package,
        _id: { $ne: booking._id },
        status: { $nin: ['rejected', 'cancelled'] },
      });
      const avail = isPackageAvailable(
        pkg,
        booking.startDate,
        booking.travellers,
        existing
      );
      if (!avail.ok) {
        return res.status(409).json({ message: `Cannot confirm: ${avail.reason}` });
      }
      booking.policySnapshot = toPolicySnapshot(pkg?.cancellationPolicy);
    }

    if (booking.type !== 'guide') {
      await saveAcceptance(booking, 'confirmed');
    }

    await notifyBoth(booking.tourist, booking.provider, {
      title: 'Booking confirmed',
      message: `${booking.title} is confirmed. Complete payment to receive the invoice.`,
      type: 'booking',
      link: '/tourist/bookings',
      providerLink: providerBookingsLink(booking.type),
    });
    await emailBookingParties(
      booking,
      'Booking confirmed',
      `<p><strong>${escapeHtml(booking.title)}</strong> is confirmed.</p>
       ${bookingDatesHtml(booking)}
       <p>${
         booking.paymentStatus === 'paid'
           ? 'Your payment has been received. You can view your invoice in My Bookings.'
           : 'Complete payment to receive the invoice.'
       }</p>
       <p>Total: <strong>NPR ${Number(booking.totalAmount || 0).toLocaleString()}</strong></p>`
    );

    await emitToAdmins('sidebar:update', { type: 'booking' }).catch(() => {});
    res.json({ message: 'Booking confirmed', booking });
  } catch (error) {
    console.error('Accept booking failed:', error);
    res.status(error.status || 500).json({
      message: error.message || 'Could not accept booking',
    });
  }
});

router.post('/:id/reject', requireAuth, loadUser, async (req, res) => {
  try {
    const ctx = await loadOwnedBooking(req, res);
    if (!ctx) return;
    if (!ctx.isProvider) {
      return res.status(403).json({ message: 'Only the provider can reject' });
    }
    if (ctx.booking.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending bookings can be rejected' });
    }
    const wasPaid = ctx.booking.paymentStatus === 'paid';
    ctx.booking.status = 'rejected';
    ctx.booking.notes = req.body.reason || ctx.booking.notes;
    if (wasPaid) {
      ctx.booking.refundAmount =
        ctx.booking.paidAmount || ctx.booking.totalAmount;
      ctx.booking.refundStatus = 'pending';
      try {
        await refundPaidBooking(ctx.booking, ctx.booking.refundAmount);
      } catch (error) {
        console.error('Khalti rejection refund failed:', error);
      }
    }
    await ctx.booking.save();
    const namedBooking = await Booking.findById(ctx.booking._id)
      .populate('hotel', 'name')
      .populate('guide', 'name')
      .populate('activity', 'name')
      .populate('package', 'name')
      .lean();
    const rejectedName = bookingDisplayName(namedBooking || ctx.booking);
    const rejectNote = `${rejectedName} was rejected.${
      wasPaid
        ? ctx.booking.refundStatus === 'processed'
          ? ' Your Khalti payment was refunded.'
          : ' Your refund is pending.'
        : ''
    }`;
    await Notification.notify(ctx.booking.tourist, {
      title: 'Booking rejected',
      message: rejectNote,
      type: 'booking',
      link: '/tourist/bookings',
    });
    try {
      const tourist = await User.findById(ctx.booking.tourist);
      if (tourist?.email) {
        await sendBookingEmail({
          to: tourist.email,
          name: tourist.name,
          subject: 'Booking rejected — GhumDhim',
          headline: 'Booking rejected',
          detailsHtml: `<p><strong>${rejectedName}</strong> was rejected.</p>
       <p>${
         wasPaid
           ? ctx.booking.refundStatus === 'processed'
             ? 'Your Khalti payment was refunded.'
             : 'Your refund is pending.'
           : 'No payment was collected for this request.'
       }</p>`,
        });
      }
    } catch (mailError) {
      console.warn('Booking reject email skipped:', mailError.message);
    }
    await emitToAdmins('sidebar:update', { type: 'booking' }).catch(() => {});
    res.json({ message: 'Booking rejected', booking: ctx.booking });
  } catch {
    res.status(500).json({ message: 'Could not reject booking' });
  }
});

router.post('/:id/cancel', requireAuth, loadUser, async (req, res) => {
  try {
    const ctx = await loadOwnedBooking(req, res);
    if (!ctx) return;
    if (!ctx.isTourist && !ctx.isProvider) {
      return res.status(403).json({
        message: 'Only the traveller or provider can cancel this booking',
      });
    }
    const { booking } = ctx;
    if (['cancelled', 'rejected', 'completed'].includes(booking.status)) {
      return res.status(400).json({ message: 'Cannot cancel this booking' });
    }

    const start =
      booking.checkIn || booking.startDate || booking.date || new Date();
    const hours = hoursUntil(start);
    const wasPaid = booking.paymentStatus === 'paid';
    const awaitingAcceptance = ['pending', 'requested'].includes(booking.status);
    const refundBase = wasPaid
      ? booking.paidAmount || booking.totalAmount
      : 0;
    const refund = wasPaid
      ? awaitingAcceptance
        ? {
            refundAmount: refundBase,
            refundPercent: 100,
            reason: 'Full refund before provider acceptance',
          }
        : calculateRefund(booking.policySnapshot, refundBase, hours)
      : {
          refundAmount: 0,
          refundPercent: 0,
          reason: 'No payment collected — nothing to refund',
        };

    booking.status = 'cancelled';
    booking.refundAmount = refund.refundAmount;
    booking.refundStatus =
      refund.refundAmount > 0 ? 'pending' : 'not_applicable';
    if (wasPaid && refund.refundAmount > 0) {
      try {
        await refundPaidBooking(booking, refund.refundAmount);
      } catch (error) {
        console.error('Khalti cancellation refund failed:', error);
        // Keep the payment paid and refund pending until an operator retries.
        booking.paymentStatus = 'paid';
        booking.refundStatus = 'pending';
      }
    }
    await booking.save();

    await notifyBoth(booking.tourist, booking.provider, {
      title: 'Booking cancelled',
      message: `${booking.title} cancelled. ${refund.reason}. ${
        booking.refundStatus === 'processed'
          ? `Refunded NPR ${refund.refundAmount} through Khalti`
          : booking.refundStatus === 'pending'
            ? `Refund of NPR ${refund.refundAmount} is pending`
            : 'No refund applies'
      }`,
      type: 'refund',
      link: '/tourist/bookings',
      providerLink: providerBookingsLink(booking.type),
    });

    await emitToAdmins('sidebar:update', { type: 'booking' }).catch(() => {});
    res.json({ message: 'Booking cancelled', booking, refund });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not cancel' });
  }
});

router.post('/:id/reschedule', requireAuth, loadUser, async (req, res) => {
  try {
    const ctx = await loadOwnedBooking(req, res);
    if (!ctx) return;
    const { booking, isTourist } = ctx;
    if (!isTourist && !ctx.isAdmin) {
      return res.status(403).json({ message: 'Tourist must request reschedule' });
    }
    const confirmed =
      booking.type === 'guide'
        ? GUIDE_CONFIRM.includes(booking.status)
        : HOTEL_CONFIRM.includes(booking.status) ||
          ['confirmed', 'completed'].includes(booking.status);
    if (!confirmed && booking.status !== 'confirmed' && booking.status !== 'accepted' && booking.status !== 'upcoming') {
      return res.status(400).json({
        message: 'Only confirmed bookings can be rescheduled',
      });
    }

    booking.rescheduleRequest = {
      requestedAt: new Date(),
      newCheckIn: req.body.newCheckIn || null,
      newCheckOut: req.body.newCheckOut || null,
      newStartDate: req.body.newStartDate || null,
      newEndDate: req.body.newEndDate || null,
      newDate: req.body.newDate || null,
      newTimeSlot: normalizeTimeSlot(req.body.newTimeSlot || booking.timeSlot),
      status: 'pending',
      reason: req.body.reason || '',
    };
    await booking.save();

    if (booking.provider) {
      await Notification.notify(booking.provider, {
        title: 'Reschedule requested',
        message: `${booking.title}: tourist requested new dates`,
        type: 'reschedule',
        link:
          booking.type === 'hotel'
            ? '/hotel/bookings'
            : booking.type === 'guide'
              ? '/guide/bookings'
              : '/provider/bookings',
      });
    }

    res.json({ message: 'Reschedule requested', booking });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Reschedule failed' });
  }
});

router.post(
  '/:id/reschedule/respond',
  requireAuth,
  loadUser,
  async (req, res) => {
    try {
      const ctx = await loadOwnedBooking(req, res);
      if (!ctx) return;
      const { booking, isProvider, isAdmin } = ctx;
      if (!isProvider && !isAdmin) {
        return res.status(403).json({ message: 'Only provider can respond' });
      }
      if (booking.paymentExpiredAt) {
        return res.status(409).json({ message: PAYMENT_EXPIRED_MESSAGE });
      }
      if (booking.rescheduleRequest?.status !== 'pending') {
        return res.status(400).json({ message: 'No pending reschedule request' });
      }

      const approve = Boolean(req.body.approve);
      if (!approve) {
        booking.rescheduleRequest.status = 'rejected';
        await booking.save();
        await Notification.notify(booking.tourist, {
          title: 'Reschedule rejected',
          message: `Original booking for ${booking.title} is unchanged.`,
          type: 'reschedule',
          link: '/tourist/bookings',
        });
        return res.json({
          message: 'Reschedule rejected — original booking unchanged',
          booking,
        });
      }

      // CRITICAL: recheck availability; if unavailable, reject and keep original
      let avail = { ok: true };
      if (booking.type === 'hotel') {
        const hotel = await Hotel.findById(booking.hotel);
        const existing = await Booking.find({
          type: 'hotel',
          hotel: booking.hotel,
          _id: { $ne: booking._id },
          status: { $nin: ['rejected', 'cancelled'] },
        });
        avail = isRoomAvailable(
          hotel,
          booking.roomId,
          booking.rescheduleRequest.newCheckIn,
          booking.rescheduleRequest.newCheckOut,
          existing
        );
        if (!avail.ok) {
          booking.rescheduleRequest.status = 'rejected';
          booking.rescheduleRequest.reason = avail.reason;
          await booking.save();
          await Notification.notify(booking.tourist, {
            title: 'Reschedule unavailable',
            message: `${avail.reason}. Your original booking is unchanged.`,
            type: 'reschedule',
            link: '/tourist/bookings',
          });
          return res.status(409).json({
            message: `${avail.reason}. Original booking unchanged.`,
            booking,
          });
        }
        const nights = nightsBetween(
          booking.rescheduleRequest.newCheckIn,
          booking.rescheduleRequest.newCheckOut
        );
        booking.checkIn = booking.rescheduleRequest.newCheckIn;
        booking.checkOut = booking.rescheduleRequest.newCheckOut;
        // Preserve snapshotted nightly rate; only nights change.
        const chargedNightly = Number(
          booking.priceSnapshot?.chargedNightly ||
            avail.room?.pricePerNight ||
            booking.totalAmount
        );
        const originalNightly = Number(
          booking.priceSnapshot?.originalNightly || chargedNightly
        );
        booking.totalAmount = chargedNightly * nights;
        booking.priceSnapshot = {
          ...(booking.priceSnapshot?.toObject?.() || booking.priceSnapshot || {}),
          originalNightly,
          chargedNightly,
          nights,
          totalOriginal: originalNightly * nights,
          totalCharged: chargedNightly * nights,
          savings: Math.max(0, (originalNightly - chargedNightly) * nights),
          quotedAt: new Date(),
        };
        if (booking.paymentStatus === 'paid') {
          const paid = Number(booking.paidAmount || 0);
          if (booking.totalAmount > paid + 0.01) {
            booking.paymentStatus = 'unpaid';
            if (booking.paymentDeadline) {
              booking.paymentDeadline = new Date(Date.now() + PAYMENT_WINDOW_MS);
            }
          }
        }
      } else if (booking.type === 'guide') {
        const guide = await Guide.findById(booking.guide);
        const existing = await Booking.find({
          type: 'guide',
          guide: booking.guide,
          _id: { $ne: booking._id },
          status: { $nin: ['rejected', 'cancelled'] },
        });
        avail = isGuideAvailable(
          guide,
          booking.rescheduleRequest.newStartDate,
          booking.rescheduleRequest.newEndDate,
          existing
        );
        if (!avail.ok) {
          booking.rescheduleRequest.status = 'rejected';
          booking.rescheduleRequest.reason = avail.reason;
          await booking.save();
          return res.status(409).json({
            message: `${avail.reason}. Original booking unchanged.`,
            booking,
          });
        }
        booking.startDate = booking.rescheduleRequest.newStartDate;
        booking.endDate = booking.rescheduleRequest.newEndDate;
      } else if (booking.type === 'activity') {
        const activity = await Activity.findById(booking.activity);
        const existing = await Booking.find({
          type: 'activity',
          activity: booking.activity,
          _id: { $ne: booking._id },
          status: { $nin: ['rejected', 'cancelled'] },
        });
        const nextSlot =
          booking.rescheduleRequest.newTimeSlot || booking.timeSlot || '';
        avail = isActivityAvailable(
          activity,
          booking.rescheduleRequest.newDate,
          booking.participants,
          existing,
          nextSlot
        );
        if (!avail.ok) {
          booking.rescheduleRequest.status = 'rejected';
          booking.rescheduleRequest.reason = avail.reason;
          await booking.save();
          return res.status(409).json({
            message: `${avail.reason}. Original booking unchanged.`,
            booking,
          });
        }
        booking.date = booking.rescheduleRequest.newDate;
        booking.timeSlot = nextSlot;
      } else if (booking.type === 'package') {
        const pkg = await Package.findById(booking.package);
        const existing = await Booking.find({
          type: 'package',
          package: booking.package,
          _id: { $ne: booking._id },
          status: { $nin: ['rejected', 'cancelled'] },
        });
        avail = isPackageAvailable(
          pkg,
          booking.rescheduleRequest.newStartDate,
          booking.travellers,
          existing
        );
        if (!avail.ok) {
          booking.rescheduleRequest.status = 'rejected';
          booking.rescheduleRequest.reason = avail.reason;
          await booking.save();
          return res.status(409).json({
            message: `${avail.reason}. Original booking unchanged.`,
            booking,
          });
        }
        booking.startDate = booking.rescheduleRequest.newStartDate;
        if (booking.rescheduleRequest.newEndDate) {
          booking.endDate = booking.rescheduleRequest.newEndDate;
        }
      }

      booking.rescheduleRequest.status = 'approved';
      if (
        ['paid', 'refunded'].includes(String(booking.paymentStatus || '')) &&
        !booking.invoiceNumber
      ) {
        booking.invoiceNumber = await generateInvoiceNumber();
      }
      await booking.save();

      await notifyBoth(booking.tourist, booking.provider, {
        title: 'Reschedule approved',
        message: `${booking.title} dates updated.`,
        type: 'reschedule',
        link: '/tourist/bookings',
        providerLink: providerBookingsLink(booking.type),
      });

      res.json({ message: 'Reschedule approved', booking });
    } catch (error) {
      console.error(error);
      res.status(500).json({ message: 'Could not process reschedule' });
    }
  }
);

router.post('/:id/check-in', requireAuth, loadUser, async (req, res) => {
  try {
    const ctx = await loadOwnedBooking(req, res);
    if (!ctx) return;
    if (!ctx.isProvider && !ctx.isAdmin) return res.status(403).json({ message: 'Forbidden' });
    if (ctx.booking.type !== 'hotel' || ctx.booking.status !== 'confirmed') {
      return res.status(400).json({ message: 'Invalid check-in' });
    }
    if (ctx.booking.paymentStatus !== 'paid') {
      return res.status(402).json({
        message: 'Guest must pay with Khalti before check-in',
      });
    }
    ctx.booking.status = 'checked_in';
    await ctx.booking.save();
    res.json({ message: 'Checked in', booking: ctx.booking });
  } catch {
    res.status(500).json({ message: 'Check-in failed' });
  }
});

router.post('/:id/complete', requireAuth, loadUser, async (req, res) => {
  try {
    const ctx = await loadOwnedBooking(req, res);
    if (!ctx) return;
    if (!ctx.isProvider && !ctx.isAdmin) return res.status(403).json({ message: 'Forbidden' });
    if (ctx.booking.paymentStatus !== 'paid') {
      return res.status(402).json({
        message: 'Booking must be paid before it can be completed',
      });
    }
    if (ctx.booking.type === 'guide' && ctx.booking.status === 'accepted') {
      ctx.booking.status = 'ongoing';
    } else if (ctx.booking.type === 'guide' && ctx.booking.status === 'ongoing') {
      ctx.booking.status = 'completed';
    } else {
      ctx.booking.status = 'completed';
    }
    await ctx.booking.save();
    res.json({ message: 'Status updated', booking: ctx.booking });
  } catch {
    res.status(500).json({ message: 'Update failed' });
  }
});

router.post('/:id/start-tour', requireAuth, loadUser, async (req, res) => {
  try {
    const ctx = await loadOwnedBooking(req, res);
    if (!ctx) return;
    if (!ctx.isProvider && !ctx.isAdmin) {
      return res.status(403).json({ message: 'Only the provider can start the tour' });
    }
    if (ctx.booking.type !== 'guide') {
      return res.status(400).json({ message: 'Guide booking only' });
    }
    if (ctx.booking.paymentStatus !== 'paid') {
      return res.status(402).json({
        message: 'Tourist must pay with Khalti before the tour can start',
      });
    }
    ctx.booking.status = 'ongoing';
    await ctx.booking.save();
    res.json({ message: 'Tour started', booking: ctx.booking });
  } catch {
    res.status(500).json({ message: 'Failed' });
  }
});

/** Provider sets meeting point on a guide booking */
router.patch('/:id/meeting-point', requireAuth, loadUser, async (req, res) => {
  try {
    const ctx = await loadOwnedBooking(req, res);
    if (!ctx) return;
    if (!ctx.isProvider && !ctx.isAdmin) {
      return res
        .status(403)
        .json({ message: 'Only the provider can set the meeting point' });
    }
    if (ctx.booking.type !== 'guide') {
      return res.status(400).json({ message: 'Guide booking only' });
    }
    const point = String(req.body.meetingPoint || '').trim();
    if (!point) {
      return res.status(400).json({ message: 'meetingPoint required' });
    }
    ctx.booking.meetingPoint = point;
    await ctx.booking.save();
    res.json({ message: 'Meeting point updated', booking: ctx.booking });
  } catch {
    res.status(500).json({ message: 'Update failed' });
  }
});

/** Mark refund as processed (provider or admin) */
router.post('/:id/refund/process', requireAuth, loadUser, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    const isAdmin = req.user.role === 'admin';
    const isProvider = String(booking.provider) === String(req.user._id);
    if (!isAdmin && !isProvider) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    if (booking.refundStatus !== 'pending') {
      return res.status(400).json({
        message:
          booking.refundStatus === 'processed'
            ? 'This refund is already completed'
            : 'There is no pending refund for this booking',
      });
    }
    if (
      booking.paymentStatus !== 'paid' &&
      booking.paymentStatus !== 'refunded'
    ) {
      return res.status(400).json({
        message: 'Only paid bookings can have refunds processed',
      });
    }
    await refundPaidBooking(booking, booking.refundAmount);
    await booking.save();
    await Notification.notify(booking.tourist, {
      title: 'Refund processed',
      message: `Refund of NPR ${booking.refundAmount} for ${booking.title} has been processed.`,
      type: 'refund',
      link: '/tourist/bookings',
    });
    res.json({ message: 'Refund marked processed', booking });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Refund update failed' });
  }
});

export default router;
