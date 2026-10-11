import { Router } from 'express';
import User from '../models/User.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Destination from '../models/Destination.js';
import Booking from '../models/Booking.js';
import Contact from '../models/Contact.js';
import SupportTicket from '../models/SupportTicket.js';
import Review from '../models/Review.js';
import Report from '../models/Report.js';
import Notification from '../models/Notification.js';
import Announcement from '../models/Announcement.js';
import Package from '../models/Package.js';
import PaymentAttempt from '../models/PaymentAttempt.js';
import HotelOffer from '../models/HotelOffer.js';
import { requireAuth, loadUser, requireRole } from '../utils/auth.js';
import { createTokenPair } from '../utils/tokens.js';
import {
  sendPasswordResetEmail,
  sendTicketReplyEmail,
} from '../utils/mailer.js';
import { PUBLIC_ROLES, isProviderRole } from '../utils/roles.js';
import { reconcileAttempt } from '../services/paymentService.js';
import { syncProviderListings } from '../services/providerVerification.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('admin'));

const ALL_ROLES = [...PUBLIC_ROLES, 'admin'];
const VERIFY_STATUSES = ['none', 'pending', 'verified', 'rejected', 'suspended'];
const REPORT_STATUSES = ['open', 'reviewed', 'resolved', 'dismissed'];
const CONTACT_STATUSES = ['new', 'read', 'replied', 'archived'];

const HOME_CONTENT_TYPES = {
  destination: {
    Model: Destination,
    flag: 'isPopular',
    max: 8,
    select: 'name slug image region category isPopular',
    query: {},
  },
  hotel: {
    Model: Hotel,
    flag: 'isFeatured',
    max: 4,
    select: 'name slug image destination rating isFeatured listingStatus',
    query: { listingStatus: 'approved', verified: true },
  },
  guide: {
    Model: Guide,
    flag: 'isTopRated',
    max: 4,
    select: 'name slug image location rating isTopRated listingStatus',
    query: { listingStatus: 'approved', verified: true },
  },
  activity: {
    Model: Activity,
    flag: 'isPopular',
    max: 4,
    select: 'name slug image destination rating isPopular listingStatus',
    query: { listingStatus: 'approved', verified: true },
  },
  package: {
    Model: Package,
    flag: 'isPopular',
    max: 3,
    select: 'name slug image destination rating isPopular listingStatus',
    query: { listingStatus: 'approved' },
  },
};

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parsePaging(query, { defaultLimit = 25, maxLimit = 100 } = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(maxLimit, Math.max(1, Number(query.limit) || defaultLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

router.get('/home-content', async (_req, res) => {
  try {
    const entries = await Promise.all(
      Object.entries(HOME_CONTENT_TYPES).map(async ([type, config]) => {
        const items = await config.Model.find(config.query)
          .select(config.select)
          .sort({ [config.flag]: -1, rating: -1, name: 1 })
          .lean();
        return [
          type,
          {
            max: config.max,
            items: items.map((item) => ({
              ...item,
              selected: Boolean(item[config.flag]),
            })),
          },
        ];
      })
    );
    res.json({ sections: Object.fromEntries(entries) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load home content' });
  }
});

router.patch('/home-content/:type/:id', async (req, res) => {
  try {
    const config = HOME_CONTENT_TYPES[req.params.type];
    if (!config) return res.status(400).json({ message: 'Unknown home section' });
    const selected = Boolean(req.body?.selected);
    if (selected) {
      const current = await config.Model.countDocuments({
        ...config.query,
        [config.flag]: true,
      });
      const existing = await config.Model.findById(req.params.id)
        .select(config.flag)
        .lean();
      if (!existing) return res.status(404).json({ message: 'Listing not found' });
      if (!existing[config.flag] && current >= config.max) {
        return res.status(400).json({
          message: `This section can show at most ${config.max} items.`,
        });
      }
    }
    const item = await config.Model.findByIdAndUpdate(
      req.params.id,
      { [config.flag]: selected },
      { new: true }
    )
      .select(config.select)
      .lean();
    if (!item) return res.status(404).json({ message: 'Listing not found' });
    return res.json({ item: { ...item, selected: Boolean(item[config.flag]) } });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Could not update home content' });
  }
});

async function recomputeTargetRating(targetType, targetId) {
  const stats = await Review.aggregate([
    { $match: { targetType, targetId } },
    {
      $group: {
        _id: null,
        avg: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);
  const rating = stats[0] ? Math.round(stats[0].avg * 10) / 10 : 0;
  const reviewCount = stats[0]?.count || 0;
  const Model =
    targetType === 'hotel'
      ? Hotel
      : targetType === 'guide'
        ? Guide
        : targetType === 'activity'
          ? Activity
          : Destination;
  if (!Model) return;
  await Model.findByIdAndUpdate(targetId, { rating, reviewCount });
}

function serializeUser(u) {
  return {
    id: u._id,
    name: u.name,
    email: u.email,
    phone: u.phone || '',
    avatar: u.avatar || '',
    role: u.role,
    verificationStatus: u.verificationStatus || 'none',
    verificationNotes: u.verificationNotes || '',
    businessName: u.businessName || '',
    isEmailVerified: Boolean(u.isEmailVerified),
    authProviders: u.authProviders || [],
    nationality: u.nationality || '',
    location: u.location || '',
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

/* ─── Stats / queues ─────────────────────────────────────────────── */

router.get('/stats', async (_req, res) => {
  try {
    const [
      users,
      hotels,
      guides,
      activities,
      destinations,
      bookings,
      openTickets,
      pendingProviders,
      openReports,
      newContacts,
      completedBookings,
    ] = await Promise.all([
      User.countDocuments(),
      Hotel.countDocuments(),
      Guide.countDocuments(),
      Activity.countDocuments(),
      Destination.countDocuments(),
      Booking.countDocuments(),
      SupportTicket.countDocuments({ status: { $in: ['open', 'in_progress'] } }),
      User.countDocuments({
        role: { $in: ['hotel', 'guide', 'activity'] },
        verificationStatus: 'pending',
      }),
      Report.countDocuments({ status: 'open' }),
      Contact.countDocuments({ status: 'new' }),
      Booking.find({ status: 'completed' }).select('totalAmount').lean(),
    ]);

    const revenue = completedBookings.reduce(
      (sum, b) => sum + (b.totalAmount || 0),
      0
    );

    const [byRole, byStatus, monthly, recentUsers, recentBookings] =
      await Promise.all([
        User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
        Booking.aggregate([
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        Booking.aggregate([
          {
            $group: {
              _id: {
                y: { $year: '$createdAt' },
                m: { $month: '$createdAt' },
              },
              count: { $sum: 1 },
              revenue: { $sum: '$totalAmount' },
            },
          },
          { $sort: { '_id.y': -1, '_id.m': -1 } },
          { $limit: 12 },
        ]),
        User.find({})
          .sort({ createdAt: -1 })
          .limit(6)
          .select('name email role verificationStatus createdAt avatar')
          .lean(),
        Booking.find({})
          .sort({ createdAt: -1 })
          .limit(6)
          .populate('tourist', 'name email')
          .populate('hotel', 'name')
          .populate('guide', 'name')
          .populate('activity', 'name')
          .lean(),
      ]);

    res.json({
      stats: {
        users,
        hotels,
        guides,
        activities,
        destinations,
        bookings,
        revenue,
        openTickets,
        pendingProviders,
        openReports,
        newContacts,
        byRole,
        byStatus,
        monthly: monthly.reverse(),
      },
      recentUsers: recentUsers.map(serializeUser),
      recentBookings,
      queues: {
        verifications: pendingProviders,
        support: openTickets,
        reports: openReports,
        contacts: newContacts,
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Stats failed' });
  }
});

router.get('/queues', async (_req, res) => {
  try {
    const [verifications, support, reports, contacts, hotelOffers] =
      await Promise.all([
        User.countDocuments({
          role: { $in: ['hotel', 'guide', 'activity'] },
          verificationStatus: 'pending',
        }),
        SupportTicket.countDocuments({
          status: { $in: ['open', 'in_progress'] },
        }),
        Report.countDocuments({ status: 'open' }),
        Contact.countDocuments({ status: 'new' }),
        HotelOffer.countDocuments({ status: 'pending_admin_review' }),
      ]);
    res.json({
      queues: { verifications, support, reports, contacts, hotelOffers },
    });
  } catch {
    res.status(500).json({ message: 'Could not load queues' });
  }
});

/* ─── Users ──────────────────────────────────────────────────────── */

router.get('/users', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = {};
    if (req.query.role && ALL_ROLES.includes(req.query.role)) {
      filter.role = req.query.role;
    }
    if (
      req.query.verificationStatus &&
      VERIFY_STATUSES.includes(req.query.verificationStatus)
    ) {
      filter.verificationStatus = req.query.verificationStatus;
    }
    if (req.query.q?.trim()) {
      const q = escapeRegex(req.query.q.trim());
      filter.$or = [
        { name: new RegExp(q, 'i') },
        { email: new RegExp(q, 'i') },
        { businessName: new RegExp(q, 'i') },
        { phone: new RegExp(q, 'i') },
      ];
    }

    const [total, items] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);

    res.json({
      items: items.map(serializeUser),
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch {
    res.status(500).json({ message: 'Could not load users' });
  }
});

router.get('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user) return res.status(404).json({ message: 'User not found' });

    let listing = null;
    if (user.role === 'hotel') {
      listing = await Hotel.findOne({ owner: user._id }).lean();
    } else if (user.role === 'guide') {
      listing = await Guide.findOne({ owner: user._id }).lean();
    } else if (user.role === 'activity') {
      listing = await Activity.findOne({ owner: user._id }).lean();
    }

    const [bookingCount, ticketCount] = await Promise.all([
      Booking.countDocuments({
        $or: [{ tourist: user._id }, { provider: user._id }],
      }),
      SupportTicket.countDocuments({ user: user._id }),
    ]);

    res.json({
      user: serializeUser(user),
      listing,
      stats: { bookingCount, ticketCount },
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load user' });
  }
});

router.patch('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const {
      name,
      phone,
      businessName,
      nationality,
      location,
      role,
      isEmailVerified,
    } = req.body;

    if (name !== undefined) {
      const clean = String(name).trim();
      if (clean.length < 2) {
        return res.status(400).json({ message: 'Name must be at least 2 characters' });
      }
      user.name = clean;
    }
    if (phone !== undefined) user.phone = String(phone).trim();
    if (businessName !== undefined) {
      user.businessName = String(businessName).trim();
    }
    if (nationality !== undefined) user.nationality = String(nationality).trim();
    if (location !== undefined) user.location = String(location).trim();
    if (isEmailVerified !== undefined) {
      user.isEmailVerified = Boolean(isEmailVerified);
    }

    if (role !== undefined && role !== user.role) {
      if (!ALL_ROLES.includes(role)) {
        return res.status(400).json({ message: 'Invalid role' });
      }
      if (String(user._id) === String(req.user._id) && role !== 'admin') {
        return res.status(400).json({
          message: 'You cannot demote your own admin account',
        });
      }
      if (user.role === 'admin' && role !== 'admin') {
        const otherAdmins = await User.countDocuments({
          role: 'admin',
          _id: { $ne: user._id },
          verificationStatus: { $ne: 'suspended' },
        });
        if (otherAdmins === 0) {
          return res.status(400).json({
            message: 'Cannot demote the last active admin',
          });
        }
      }
      user.role = role;
      if (isProviderRole(role) && user.verificationStatus === 'none') {
        user.verificationStatus = 'pending';
      }
      if (role === 'tourist') {
        user.verificationStatus = 'none';
      }
    }

    await user.save();
    res.json({ message: 'User updated', user: serializeUser(user) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

router.post('/users/:id/suspend', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (String(user._id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot suspend yourself' });
    }
    if (user.role === 'admin') {
      const otherAdmins = await User.countDocuments({
        role: 'admin',
        _id: { $ne: user._id },
        verificationStatus: { $ne: 'suspended' },
      });
      if (otherAdmins === 0) {
        return res
          .status(400)
          .json({ message: 'Cannot suspend the last active admin' });
      }
    }
    user.verificationStatus = 'suspended';
    if (req.body?.notes) user.verificationNotes = String(req.body.notes).trim();
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    await syncProviderListings(user, 'suspended');
    await Notification.notify(user._id, {
      title: 'Account suspended',
      message: 'Your account has been suspended by an administrator.',
      type: 'system',
      link: '/profile',
    });
    res.json({ message: 'User suspended', user: serializeUser(user) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Suspend failed' });
  }
});

router.post('/users/:id/reactivate', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.verificationStatus !== 'suspended') {
      return res.status(400).json({ message: 'User is not suspended' });
    }
    user.verificationStatus = isProviderRole(user.role) ? 'pending' : 'none';
    await user.save();
    await syncProviderListings(user, user.verificationStatus);
    await Notification.notify(user._id, {
      title: 'Account reactivated',
      message: 'Your account has been reactivated. You can sign in again.',
      type: 'system',
      link: '/profile',
    });
    res.json({ message: 'User reactivated', user: serializeUser(user) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Reactivate failed' });
  }
});

router.post('/users/:id/revoke-sessions', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();
    res.json({ message: 'All sessions revoked', user: serializeUser(user) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Revoke failed' });
  }
});

router.post('/users/:id/reset-access', async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select(
      '+passwordResetToken +passwordResetExpires'
    );
    if (!user) return res.status(404).json({ message: 'User not found' });
    const { raw, hash } = createTokenPair();
    user.passwordResetToken = hash;
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    try {
      await sendPasswordResetEmail({
        name: user.name,
        email: user.email,
        token: raw,
      });
    } catch {
      return res.status(500).json({
        message: 'Could not send reset email. Check mailer configuration.',
      });
    }
    res.json({ message: `Password reset link sent to ${user.email}` });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Reset failed' });
  }
});

/* ─── Verifications ──────────────────────────────────────────────── */

router.get('/verifications', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = {
      role: { $in: ['hotel', 'guide', 'activity'] },
    };
    if (req.query.status && VERIFY_STATUSES.includes(req.query.status)) {
      filter.verificationStatus = req.query.status;
    } else {
      filter.verificationStatus = {
        $in: ['pending', 'rejected', 'suspended', 'verified'],
      };
    }
    if (req.query.role && ['hotel', 'guide', 'activity'].includes(req.query.role)) {
      filter.role = req.query.role;
    }
    if (req.query.q?.trim()) {
      const q = escapeRegex(req.query.q.trim());
      filter.$or = [
        { name: new RegExp(q, 'i') },
        { email: new RegExp(q, 'i') },
        { businessName: new RegExp(q, 'i') },
      ];
    }

    const [total, items] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit).lean(),
    ]);

    const enriched = await Promise.all(
      items.map(async (u) => {
        let listing = null;
        if (u.role === 'hotel') {
          listing = await Hotel.findOne({ owner: u._id })
            .select('name slug listingStatus verified image destination')
            .lean();
        } else if (u.role === 'guide') {
          listing = await Guide.findOne({ owner: u._id })
            .select('name slug listingStatus verified image location specialization')
            .lean();
        } else if (u.role === 'activity') {
          listing = await Activity.findOne({ owner: u._id })
            .select('name slug listingStatus image destination')
            .lean();
        }
        return { ...serializeUser(u), listing };
      })
    );

    res.json({
      items: enriched,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch {
    res.status(500).json({ message: 'Could not load verifications' });
  }
});

async function applyVerification(req, res, status) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (!isProviderRole(user.role)) {
      return res
        .status(400)
        .json({ message: 'Only provider accounts can be verified' });
    }
    if (!VERIFY_STATUSES.includes(status) || status === 'none') {
      return res.status(400).json({ message: 'Invalid status' });
    }
    if (status === 'verified' && !String(user.businessName || '').trim()) {
      return res.status(400).json({
        message:
          'The provider must add a business or professional name before approval',
      });
    }

    user.verificationStatus = status;
    if (req.body?.notes !== undefined) {
      user.verificationNotes = String(req.body.notes || '').trim();
    }
    if (status === 'suspended') {
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    }
    await user.save();
    await syncProviderListings(user, status);
    await Notification.notify(user._id, {
      title: 'Verification update',
      message: `Your provider account is now: ${status}`,
      type: 'verification',
      link:
        user.role === 'hotel'
          ? '/hotel'
          : user.role === 'guide'
            ? '/guide'
            : '/provider',
    });
    res.json({ message: `Provider marked ${status}`, user: serializeUser(user) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Verification failed' });
  }
}

router.post('/verifications/:id/:action', async (req, res) => {
  const map = {
    approve: 'verified',
    reject: 'rejected',
    suspend: 'suspended',
  };
  const status = map[req.params.action];
  if (!status) return res.status(400).json({ message: 'Invalid action' });
  return applyVerification(req, res, status);
});

router.patch('/users/:id/verification', async (req, res) => {
  return applyVerification(req, res, req.body?.status);
});

/* ─── Bookings ───────────────────────────────────────────────────── */

router.get('/bookings', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.query.type) filter.type = req.query.type;
    if (req.query.refundStatus) filter.refundStatus = req.query.refundStatus;
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
    }

    const [total, items] = await Promise.all([
      Booking.countDocuments(filter),
      Booking.find(filter)
        .populate('tourist', 'name email phone')
        .populate('provider', 'name email role')
        .populate('hotel', 'name slug')
        .populate('guide', 'name slug')
        .populate('activity', 'name slug')
        .populate('package', 'name slug')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch {
    res.status(500).json({ message: 'Could not load bookings' });
  }
});

router.get('/bookings/:id', async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('tourist', 'name email phone avatar')
      .populate('provider', 'name email role phone')
      .populate('hotel', 'name slug image')
      .populate('guide', 'name slug image')
      .populate('activity', 'name slug image')
      .populate('package', 'name slug image')
      .lean();
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    res.json({ booking });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load booking' });
  }
});

/* ─── Payments ───────────────────────────────────────────────────── */

router.get('/payments', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query, { defaultLimit: 20 });
    const filter = {};
    if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
    if (req.query.refundStatus) filter.refundStatus = req.query.refundStatus;
    if (req.query.type) filter.type = req.query.type;
    if (req.query.q?.trim()) {
      const q = escapeRegex(req.query.q.trim());
      filter.$or = [
        { title: new RegExp(q, 'i') },
        { invoiceNumber: new RegExp(q, 'i') },
      ];
    }

    const [total, items, summaryRows] = await Promise.all([
      Booking.countDocuments(filter),
      Booking.find(filter)
        .populate('tourist', 'name email phone')
        .populate('provider', 'name email role')
        .populate('hotel', 'name slug')
        .populate('guide', 'name slug')
        .populate('activity', 'name slug')
        .populate('package', 'name slug')
        .populate('paymentAttempt')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Booking.aggregate([
        {
          $group: {
            _id: '$paymentStatus',
            count: { $sum: 1 },
            amount: { $sum: { $ifNull: ['$paidAmount', 0] } },
          },
        },
      ]),
    ]);

    const summary = {
      unpaid: 0,
      initiated: 0,
      paid: 0,
      failed: 0,
      refunded: 0,
      paidAmount: 0,
      refundPending: await Booking.countDocuments({ refundStatus: 'pending' }),
    };
    for (const row of summaryRows) {
      const key = row._id || 'unpaid';
      if (key in summary) summary[key] = row.count;
      if (key === 'paid' || key === 'refunded') {
        summary.paidAmount += Number(row.amount || 0);
      }
    }

    res.json({
      items,
      summary,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    console.error('Admin payments list failed:', error);
    res.status(500).json({ message: error.message || 'Could not load payments' });
  }
});

router.get('/payments/:id', async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('tourist', 'name email phone')
      .populate('provider', 'name email role')
      .populate('hotel', 'name slug')
      .populate('guide', 'name slug')
      .populate('activity', 'name slug')
      .populate('package', 'name slug')
      .lean();
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    const attempts = await PaymentAttempt.find({ booking: booking._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ booking, attempts });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load payment' });
  }
});

router.post('/payments/:id/reconcile', async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    let attemptId = booking.paymentAttempt;
    if (!attemptId) {
      const latest = await PaymentAttempt.findOne({ booking: booking._id }).sort({
        createdAt: -1,
      });
      attemptId = latest?._id;
    }
    if (!attemptId) {
      return res.status(400).json({ message: 'No payment attempt to reconcile' });
    }

    const result = await reconcileAttempt(attemptId);
    if (result.error) {
      return res.status(result.error.status).json({ message: result.error.message });
    }
    res.json({
      message: result.paid || result.alreadyPaid ? 'Payment confirmed' : 'Payment still unpaid',
      paid: Boolean(result.paid || result.alreadyPaid),
      booking: result.booking,
      attempt: result.attempt,
      remote: result.remote || null,
    });
  } catch (error) {
    console.error('Admin payment reconcile failed:', error);
    res.status(500).json({ message: error.message || 'Could not reconcile payment' });
  }
});

/* ─── Destinations ───────────────────────────────────────────────── */

function slugifyDest(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

router.get('/destinations', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query, { defaultLimit: 50 });
    const filter = {};
    if (req.query.q?.trim()) {
      const q = escapeRegex(req.query.q.trim());
      filter.$or = [
        { name: new RegExp(q, 'i') },
        { region: new RegExp(q, 'i') },
        { province: new RegExp(q, 'i') },
      ];
    }
    if (req.query.category) filter.category = req.query.category;
    if (req.query.featured === 'true') filter.isFeatured = true;
    if (req.query.popular === 'true') filter.isPopular = true;

    const [total, items] = await Promise.all([
      Destination.countDocuments(filter),
      Destination.find(filter)
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch {
    res.status(500).json({ message: 'Could not load destinations' });
  }
});

router.post('/destinations', async (req, res) => {
  try {
    const {
      slug,
      name,
      tagline,
      description,
      category,
      region,
      province,
      image,
      latitude,
      longitude,
      estimatedDailyBudget,
    } = req.body;
    if (!name?.trim()) {
      return res.status(400).json({ message: 'Name required' });
    }
    const dest = await Destination.create({
      slug: slug?.trim() || `${slugifyDest(name)}-${Date.now().toString(36)}`,
      name: name.trim(),
      tagline: tagline?.trim() || `Discover ${name.trim()}`,
      description: description || '',
      category: category || 'nature',
      region: region || 'Nepal',
      province: province || 'Bagmati',
      image:
        image ||
        'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=800',
      latitude: latitude != null && latitude !== '' ? Number(latitude) : null,
      longitude:
        longitude != null && longitude !== '' ? Number(longitude) : null,
      estimatedDailyBudget: Number(estimatedDailyBudget) || 5000,
      isPopular: Boolean(req.body.isPopular),
      isFeatured: Boolean(req.body.isFeatured),
      attractions: Array.isArray(req.body.attractions) ? req.body.attractions : [],
    });
    res.status(201).json({ message: 'Destination created', destination: dest });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Create failed' });
  }
});

router.patch('/destinations/:id', async (req, res) => {
  try {
    const dest = await Destination.findById(req.params.id);
    if (!dest) return res.status(404).json({ message: 'Not found' });
    const fields = [
      'isPopular',
      'isFeatured',
      'estimatedDailyBudget',
      'bestMonths',
      'latitude',
      'longitude',
      'attractions',
      'name',
      'tagline',
      'description',
      'category',
      'region',
      'province',
      'image',
      'slug',
      'gallery',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) dest[f] = req.body[f];
    }
    if (req.body.attraction?.name) {
      dest.attractions = [
        ...(dest.attractions || []),
        {
          name: String(req.body.attraction.name).trim(),
          image: req.body.attraction.image || '',
          description: req.body.attraction.description || '',
        },
      ];
    }
    if (req.body.removeAttractionId) {
      dest.attractions = (dest.attractions || []).filter(
        (a) => String(a._id) !== String(req.body.removeAttractionId)
      );
    }
    if (req.body.updateAttraction?.id) {
      const atr = (dest.attractions || []).id(req.body.updateAttraction.id);
      if (atr) {
        if (req.body.updateAttraction.name !== undefined) {
          atr.name = req.body.updateAttraction.name;
        }
        if (req.body.updateAttraction.description !== undefined) {
          atr.description = req.body.updateAttraction.description;
        }
        if (req.body.updateAttraction.image !== undefined) {
          atr.image = req.body.updateAttraction.image;
        }
      }
    }
    await dest.save();
    res.json({ message: 'Destination updated', destination: dest });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

router.delete('/destinations/:id', async (req, res) => {
  try {
    const dest = await Destination.findById(req.params.id);
    if (!dest) return res.status(404).json({ message: 'Not found' });

    const [hotelCount, activityCount, packageCount] = await Promise.all([
      Hotel.countDocuments({
        $or: [{ destination: dest.name }, { destination: dest.slug }],
      }),
      Activity.countDocuments({
        $or: [{ destination: dest.name }, { destination: dest.slug }],
      }),
      Package.countDocuments({
        $or: [{ destination: dest.name }, { destination: dest.slug }],
      }),
    ]);

    if (hotelCount + activityCount + packageCount > 0) {
      return res.status(400).json({
        message: `Cannot delete: linked to ${hotelCount} hotels, ${activityCount} activities, ${packageCount} packages`,
      });
    }

    await dest.deleteOne();
    res.json({ message: 'Destination deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Delete failed' });
  }
});

router.get('/hotels', async (_req, res) => {
  try {
    const items = await Hotel.find({})
      .select('name slug destination isFeatured rating listingStatus')
      .sort({ name: 1 })
      .limit(200)
      .lean();
    res.json({ items });
  } catch {
    res.status(500).json({ message: 'Could not load hotels' });
  }
});

router.patch('/hotels/:id', async (req, res) => {
  try {
    const hotel = await Hotel.findById(req.params.id);
    if (!hotel) return res.status(404).json({ message: 'Not found' });
    if (req.body.isFeatured !== undefined) {
      hotel.isFeatured = req.body.isFeatured;
    }
    await hotel.save();
    res.json({ message: 'Hotel updated', hotel });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

/* ─── Reviews ────────────────────────────────────────────────────── */

router.get('/reviews', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = {};
    if (req.query.targetType) filter.targetType = req.query.targetType;
    if (req.query.minRating) {
      filter.rating = { $gte: Number(req.query.minRating) };
    }

    const [total, items] = await Promise.all([
      Review.countDocuments(filter),
      Review.find(filter)
        .populate('tourist', 'name email avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch {
    res.status(500).json({ message: 'Could not load reviews' });
  }
});

router.delete('/reviews/:id', async (req, res) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ message: 'Review not found' });
    const { targetType, targetId } = review;
    await review.deleteOne();
    await recomputeTargetRating(targetType, targetId);
    res.json({ message: 'Review removed' });
  } catch {
    res.status(500).json({ message: 'Delete failed' });
  }
});

/* ─── Reports ────────────────────────────────────────────────────── */

router.get('/reports', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = {};
    if (req.query.status && REPORT_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.targetType) filter.targetType = req.query.targetType;

    const [total, items] = await Promise.all([
      Report.countDocuments(filter),
      Report.find(filter)
        .populate('reporter', 'name email')
        .populate('reviewedBy', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch {
    res.status(500).json({ message: 'Could not load reports' });
  }
});

router.patch('/reports/:id', async (req, res) => {
  try {
    const report = await Report.findById(req.params.id);
    if (!report) return res.status(404).json({ message: 'Report not found' });
    const status = req.body.status || 'reviewed';
    if (!REPORT_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    report.status = status;
    if (req.body.resolutionNotes !== undefined) {
      report.resolutionNotes = String(req.body.resolutionNotes || '').trim();
    }
    report.reviewedBy = req.user._id;
    report.reviewedAt = new Date();
    await report.save();
    res.json({ report });
  } catch {
    res.status(500).json({ message: 'Update failed' });
  }
});

/* ─── Support ────────────────────────────────────────────────────── */

router.get('/support', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = {};
    if (req.query.status === 'active') {
      filter.status = { $in: ['open', 'in_progress'] };
    } else if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.priority) filter.priority = req.query.priority;
    if (req.query.category) filter.category = req.query.category;

    const [total, items] = await Promise.all([
      SupportTicket.countDocuments(filter),
      SupportTicket.find(filter)
        .populate('user', 'name email role avatar')
        .sort({ lastActivityAt: -1, createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch {
    res.status(500).json({ message: 'Could not load tickets' });
  }
});

router.patch('/support/:id', async (req, res) => {
  try {
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    if (req.body.status) ticket.status = req.body.status;
    if (req.body.priority) ticket.priority = req.body.priority;
    if (req.body.adminReply !== undefined) {
      const body = String(req.body.adminReply || '').trim();
      ticket.adminReply = body;
      if (body) {
        ticket.replies.push({
          author: req.user._id,
          authorName: req.user.name || 'Support team',
          role: 'admin',
          body: body.slice(0, 4000),
        });
        ticket.lastActivityAt = new Date();
        if (ticket.status === 'open') ticket.status = 'in_progress';
      }
    }
    if (
      ['resolved', 'closed'].includes(ticket.status) &&
      !ticket.resolvedAt
    ) {
      ticket.resolvedAt = new Date();
    }
    const replyJustAdded =
      req.body.adminReply !== undefined &&
      String(req.body.adminReply || '').trim().length > 0;

    if (replyJustAdded && !ticket.accessToken) {
      ticket.accessToken = SupportTicket.createAccessToken();
    }

    await ticket.save();

    if (replyJustAdded) {
      if (ticket.user) {
        const owner = await User.findById(ticket.user).select('role').lean();
        const role = owner?.role || 'tourist';
        const supportLink =
          role === 'activity'
            ? '/provider/support'
            : role === 'admin'
              ? '/admin/support'
              : `/${role}/support`;
        await Notification.notify(ticket.user, {
          title: `Reply on ${ticket.ticketNumber || 'your ticket'}`,
          message: `Admin replied to “${ticket.subject}”`,
          type: 'support',
          link: supportLink,
        });
      }

      if (ticket.guestEmail && ticket.accessToken) {
        try {
          await sendTicketReplyEmail({
            name: ticket.guestName || 'there',
            email: ticket.guestEmail,
            subject: ticket.subject,
            ticketNumber: ticket.ticketNumber,
            accessToken: ticket.accessToken,
            replyBody: String(req.body.adminReply || '').trim(),
            status: ticket.status,
          });
        } catch (mailErr) {
          console.error('Ticket reply email failed:', mailErr.message);
        }
      }
    }

    const populated = await SupportTicket.findById(ticket._id)
      .populate('user', 'name email role avatar')
      .lean();
    res.json({ message: 'Ticket updated', ticket: populated });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

router.post('/support/:id/close', async (req, res) => {
  try {
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    ticket.status = 'closed';
    ticket.resolvedAt = new Date();
    await ticket.save();
    res.json({ message: 'Ticket closed', ticket });
  } catch {
    res.status(500).json({ message: 'Could not close ticket' });
  }
});

/* ─── Contacts ───────────────────────────────────────────────────── */

router.get('/contacts', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = {};
    if (req.query.status && CONTACT_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.q?.trim()) {
      const q = escapeRegex(req.query.q.trim());
      filter.$or = [
        { name: new RegExp(q, 'i') },
        { email: new RegExp(q, 'i') },
        { subject: new RegExp(q, 'i') },
      ];
    }

    const [total, items] = await Promise.all([
      Contact.countDocuments(filter),
      Contact.find(filter)
        .populate('repliedBy', 'name')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch {
    res.status(500).json({ message: 'Could not load contacts' });
  }
});

router.patch('/contacts/:id', async (req, res) => {
  try {
    const contact = await Contact.findById(req.params.id);
    if (!contact) return res.status(404).json({ message: 'Contact not found' });

    if (req.body.status && CONTACT_STATUSES.includes(req.body.status)) {
      contact.status = req.body.status;
    }
    if (req.body.adminReply !== undefined) {
      contact.adminReply = String(req.body.adminReply || '').trim();
      if (contact.adminReply) {
        contact.status = 'replied';
        contact.repliedAt = new Date();
        contact.repliedBy = req.user._id;
      }
    }
    if (contact.status === 'new' && req.body.markRead) {
      contact.status = 'read';
    }
    await contact.save();
    res.json({ message: 'Contact updated', contact });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

/* ─── Announcements ──────────────────────────────────────────────── */

router.get('/announcements', async (req, res) => {
  try {
    const { page, limit, skip } = parsePaging(req.query);
    const filter = {};
    if (req.query.status) filter.status = req.query.status;

    const [total, items] = await Promise.all([
      Announcement.countDocuments(filter),
      Announcement.find(filter)
        .populate('createdBy', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      items,
      pagination: {
        page,
        limit,
        total,
        pages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch {
    res.status(500).json({ message: 'Could not load announcements' });
  }
});

router.post('/announcements', async (req, res) => {
  try {
    const { title, message, roles, link } = req.body;
    if (!title?.trim() || !message?.trim()) {
      return res.status(400).json({ message: 'Title and message required' });
    }
    const targetRoles = Array.isArray(roles)
      ? roles.filter((r) => ALL_ROLES.includes(r))
      : [];
    const filter = targetRoles.length ? { role: { $in: targetRoles } } : {};
    const users = await User.find(filter).select('_id');

    const announcement = await Announcement.create({
      title: title.trim(),
      message: message.trim(),
      roles: targetRoles,
      link: String(link || '').trim(),
      status: 'active',
      audienceCount: users.length,
      createdBy: req.user._id,
    });

    if (users.length) {
      await Notification.insertMany(
        users.map((u) => ({
          user: u._id,
          title: announcement.title,
          message: announcement.message,
          type: 'announcement',
          link: announcement.link || '',
        }))
      );
    }

    res.status(201).json({
      message: `Announcement sent to ${users.length} users`,
      announcement,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not send announcement' });
  }
});

router.patch('/announcements/:id', async (req, res) => {
  try {
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found' });
    }
    if (req.body.status === 'inactive' || req.body.status === 'active') {
      announcement.status = req.body.status;
    }
    if (req.body.title !== undefined) announcement.title = String(req.body.title).trim();
    if (req.body.message !== undefined) {
      announcement.message = String(req.body.message).trim();
    }
    if (req.body.link !== undefined) announcement.link = String(req.body.link).trim();
    await announcement.save();
    res.json({ message: 'Announcement updated', announcement });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

/* legacy analytics alias used by old page */
router.get('/analytics', async (_req, res) => {
  try {
    const [users, bookings, hotels, guides, activities] = await Promise.all([
      User.countDocuments(),
      Booking.countDocuments(),
      Hotel.countDocuments(),
      Guide.countDocuments(),
      Activity.countDocuments(),
    ]);
    const monthly = await Booking.aggregate([
      {
        $group: {
          _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } },
          count: { $sum: 1 },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { '_id.y': -1, '_id.m': -1 } },
      { $limit: 12 },
    ]);
    res.json({
      stats: { users, bookings, hotels, guides, activities, monthly },
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Analytics failed' });
  }
});

export default router;
