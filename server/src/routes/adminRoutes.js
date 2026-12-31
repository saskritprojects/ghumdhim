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
import { publicReviewMatch } from '../services/reviewStats.js';
import { createTokenPair } from '../utils/tokens.js';
import {
  sendPasswordResetEmail,
  sendTicketReplyEmail,
  sendGenericEmail,
} from '../utils/mailer.js';
import {
  appendTicketClosedMessage,
  appendTicketResolvedMessage,
  ticketLabel,
} from '../utils/ticketHelpers.js';
import {
  notifyTicketClosed,
  notifyTicketResolved,
} from '../services/ticketNotify.js';
import { emitToUser } from '../utils/realtime.js';
import { PUBLIC_ROLES, isProviderRole } from '../utils/roles.js';
import { reconcileAttempt } from '../services/paymentService.js';
import { syncProviderListings } from '../services/providerVerification.js';
import { hasSubmittedKyc, isKycComplete, KYC_SUBMITTED_MATCH } from '../utils/kyc.js';
import { countAdminQueues, QUEUE_KEYS } from '../services/adminQueues.js';
import { emitSidebar } from '../utils/realtime.js';
import { emitToAdmins } from '../utils/adminNotify.js';
import { findOwnHotel } from '../utils/ownerHotel.js';
import { deleteUserAccount } from '../services/deleteUserAccount.js';
import { geocodePlace, searchPlaces } from '../services/weatherService.js';
import {
  publicHotelFilter,
  publicListingFilter,
  publicPackageFilter,
} from '../utils/listingFilter.js';
import HomeContent from '../models/HomeContent.js';
import {
  HOME_CONTENT_LIMITS,
  combineHomeQuery,
  getSavedHomeIds,
} from '../services/homeContent.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('admin'));

const ALL_ROLES = [...PUBLIC_ROLES, 'admin'];
const VERIFY_STATUSES = ['none', 'pending', 'verified', 'rejected', 'suspended'];

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readSuspensionReason(body) {
  const reason = String(body?.reason || body?.notes || '').trim();
  if (!reason) return { error: 'A suspension reason is required' };
  if (reason.length < 5) {
    return { error: 'Please give a clearer suspension reason' };
  }
  if (reason.length > 500) {
    return { error: 'Suspension reason must be 500 characters or fewer' };
  }
  return { reason };
}

function suspensionNotice(reason) {
  return `Your account has been suspended. Reason: ${reason}`;
}
const REPORT_STATUSES = ['open', 'reviewed', 'resolved', 'dismissed'];
const CONTACT_STATUSES = ['new', 'read', 'replied', 'archived'];

const HOME_CONTENT_TYPES = {
  destination: {
    Model: Destination,
    flag: 'isPopular',
    max: HOME_CONTENT_LIMITS.destination,
    select: 'name slug image region category isPopular',
    query: () => ({}),
  },
  hotel: {
    Model: Hotel,
    flag: 'isFeatured',
    max: HOME_CONTENT_LIMITS.hotel,
    select: 'name slug image destination rating isFeatured listingStatus',
    query: () => publicHotelFilter(),
  },
  guide: {
    Model: Guide,
    flag: 'isTopRated',
    max: HOME_CONTENT_LIMITS.guide,
    select: 'name slug image location rating isTopRated listingStatus',
    query: () => publicListingFilter(),
  },
  activity: {
    Model: Activity,
    flag: 'isPopular',
    max: HOME_CONTENT_LIMITS.activity,
    select: 'name slug image destination rating isPopular listingStatus',
    query: () => publicListingFilter(),
  },
  package: {
    Model: Package,
    flag: 'isPopular',
    max: HOME_CONTENT_LIMITS.package,
    select: 'name slug image destination rating isPopular listingStatus',
    query: () => publicPackageFilter(),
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

async function buildHomeSection(type, config) {
  const baseQuery = await config.query();
  const [items, savedIds] = await Promise.all([
    config.Model.find(baseQuery)
      .select(config.select)
      .sort({ [config.flag]: -1, rating: -1, name: 1 })
      .lean(),
    getSavedHomeIds(type),
  ]);

  let selectedIds;
  if (savedIds !== null) {
    const validSet = new Set(items.map((item) => String(item._id)));
    selectedIds = [...new Set(savedIds.filter((id) => validSet.has(id)))].slice(
      0,
      config.max
    );
  } else {
    selectedIds = items
      .filter((item) => Boolean(item[config.flag]))
      .slice(0, config.max)
      .map((item) => String(item._id));
  }

  const selectedSet = new Set(selectedIds);
  const orderMap = new Map(selectedIds.map((id, index) => [id, index]));
  const mapped = items
    .map((item) => ({
      ...item,
      selected: selectedSet.has(String(item._id)),
    }))
    .sort((a, b) => {
      if (a.selected !== b.selected) return a.selected ? -1 : 1;
      if (a.selected && b.selected) {
        return (
          (orderMap.get(String(a._id)) ?? 0) -
          (orderMap.get(String(b._id)) ?? 0)
        );
      }
      const rDiff = (Number(b.rating) || 0) - (Number(a.rating) || 0);
      if (rDiff) return rDiff;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });

  return {
    max: config.max,
    selectedIds,
    items: mapped,
  };
}

router.get('/home-content', async (_req, res) => {
  try {
    const entries = await Promise.all(
      Object.entries(HOME_CONTENT_TYPES).map(async ([type, config]) => [
        type,
        await buildHomeSection(type, config),
      ])
    );
    res.set('Cache-Control', 'no-store');
    res.json({ sections: Object.fromEntries(entries) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load home content' });
  }
});

router.put('/home-content/:type', async (req, res) => {
  try {
    const type = req.params.type;
    const config = HOME_CONTENT_TYPES[type];
    if (!config) return res.status(400).json({ message: 'Unknown home section' });

    const rawIds = Array.isArray(req.body?.itemIds) ? req.body.itemIds : null;
    if (!rawIds) {
      return res.status(400).json({ message: 'itemIds array is required' });
    }

    const uniqueIds = [...new Set(rawIds.map((id) => String(id).trim()).filter(Boolean))];
    if (uniqueIds.length > config.max) {
      return res.status(400).json({
        message: `This section can show at most ${config.max} items.`,
      });
    }

    const baseQuery = await config.query();
    const validDocs = uniqueIds.length
      ? await config.Model.find(
          combineHomeQuery(baseQuery, { _id: { $in: uniqueIds } })
        )
          .select('_id')
          .lean()
      : [];
    const validSet = new Set(validDocs.map((doc) => String(doc._id)));
    const orderedValidIds = uniqueIds.filter((id) => validSet.has(id));

    if (orderedValidIds.length !== uniqueIds.length) {
      return res.status(400).json({
        message: 'One or more selected listings are not available for the home page.',
      });
    }

    await HomeContent.findOneAndUpdate(
      { type },
      {
        $set: {
          itemIds: orderedValidIds,
          updatedBy: req.user?._id || null,
        },
      },
      { upsert: true, new: true }
    );

    // Mirror legacy flags so existing sort/ML helpers stay aligned too.
    await config.Model.updateMany({}, { $set: { [config.flag]: false } });
    if (orderedValidIds.length) {
      await config.Model.updateMany(
        { _id: { $in: orderedValidIds } },
        { $set: { [config.flag]: true } }
      );
    }

    const section = await buildHomeSection(type, config);
    res.set('Cache-Control', 'no-store');
    return res.json({ type, section });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Could not save home content' });
  }
});

router.patch('/home-content/:type/:id', async (req, res) => {
  try {
    const type = req.params.type;
    const config = HOME_CONTENT_TYPES[type];
    if (!config) return res.status(400).json({ message: 'Unknown home section' });
    const selected = Boolean(req.body?.selected);
    const id = String(req.params.id);
    const currentSection = await buildHomeSection(type, config);
    let nextIds = currentSection.selectedIds.filter((entry) => entry !== id);

    if (selected) {
      const baseQuery = await config.query();
      const existing = await config.Model.findOne(
        combineHomeQuery(baseQuery, { _id: id })
      )
        .select('_id')
        .lean();
      if (!existing) {
        return res.status(404).json({
          message: 'Only verified public listings can be featured on the home page.',
        });
      }
      if (nextIds.length >= config.max) {
        return res.status(400).json({
          message: `This section can show at most ${config.max} items.`,
        });
      }
      nextIds = [...nextIds, id];
    }

    await HomeContent.findOneAndUpdate(
      { type },
      { $set: { itemIds: nextIds, updatedBy: req.user?._id || null } },
      { upsert: true, new: true }
    );

    const item = await config.Model.findByIdAndUpdate(
      id,
      { [config.flag]: selected },
      { new: true }
    )
      .select(config.select)
      .lean();
    if (!item) return res.status(404).json({ message: 'Listing not found' });
    return res.json({ item: { ...item, selected } });
  } catch (error) {
    return res.status(500).json({ message: error.message || 'Could not update home content' });
  }
});

async function recomputeTargetRating(targetType, targetId) {
  const stats = await Review.aggregate([
    { $match: publicReviewMatch({ targetType, targetId }) },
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
    suspensionReason: u.suspensionReason || '',
    businessName: u.businessName || '',
    kycCitizenshipPhoto: u.kycCitizenshipPhoto || '',
    kycBusinessPhoto: u.kycBusinessPhoto || '',
    kycBusinessDocType: u.kycBusinessDocType || '',
    kycSubmittedAt: u.kycSubmittedAt || null,
    isEmailVerified: Boolean(u.isEmailVerified),
    authProviders: u.authProviders || [],
    nationality: u.nationality || '',
    location: u.location || '',
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

async function hotelNamesByOwner(ownerIds) {
  const names = new Map();
  if (!ownerIds.length) return names;
  const hotels = await Hotel.find({ owner: { $in: ownerIds } })
    .sort({ createdAt: 1 })
    .select('owner name')
    .lean();
  for (const hotel of hotels) {
    const key = String(hotel.owner);
    if (!names.has(key) && String(hotel.name || '').trim()) {
      names.set(key, String(hotel.name).trim());
    }
  }
  return names;
}

async function serializeAdminUser(u) {
  const serialized = serializeUser(u);
  if (u.role === 'hotel') {
    const hotel = await findOwnHotel(u._id);
    const hotelName = String(hotel?.name || '').trim();
    if (hotelName) serialized.businessName = hotelName;
  }
  return serialized;
}

async function hotelOwnerIdsMatching(query) {
  const hotels = await Hotel.find({ name: new RegExp(query, 'i') })
    .select('owner')
    .lean();
  return hotels.map((hotel) => hotel.owner).filter(Boolean);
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
        ...KYC_SUBMITTED_MATCH,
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

router.get('/queues', async (req, res) => {
  try {
    res.json({ queues: await countAdminQueues(req.user) });
  } catch {
    res.status(500).json({ message: 'Could not load queues' });
  }
});

router.post('/queues/seen', async (req, res) => {
  try {
    const key = String(req.body?.key || '').trim();
    if (!QUEUE_KEYS.includes(key)) {
      return res.status(400).json({ message: 'Unknown queue' });
    }
    const admin = await User.findById(req.user._id);
    if (!admin) return res.status(404).json({ message: 'Admin not found' });
    admin.adminQueueSeen = {
      ...(admin.adminQueueSeen?.toObject?.() || admin.adminQueueSeen || {}),
      [key]: new Date(),
    };
    await admin.save();
    emitSidebar(admin._id, { section: key });
    res.json({ queues: await countAdminQueues(admin) });
  } catch {
    res.status(500).json({ message: 'Could not update queue' });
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
      const hotelOwnerIds = await hotelOwnerIdsMatching(q);
      if (hotelOwnerIds.length) filter.$or.push({ _id: { $in: hotelOwnerIds } });
    }

    const [total, items] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);
    const hotelNames = await hotelNamesByOwner(
      items.filter((u) => u.role === 'hotel').map((u) => u._id)
    );

    res.json({
      items: items.map((u) => {
        const serialized = serializeUser(u);
        const hotelName = hotelNames.get(String(u._id));
        if (u.role === 'hotel' && hotelName) serialized.businessName = hotelName;
        return serialized;
      }),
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
      listing = await findOwnHotel(user._id);
      if (listing) listing = listing.toObject();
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
      user: await serializeAdminUser(user),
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
    if (user.role === 'guide') {
      user.businessName = String(user.name || '').trim().slice(0, 120);
    } else if (businessName !== undefined) {
      user.businessName = String(businessName).trim();
      if (user.role === 'hotel' && user.businessName) {
        const hotel = await findOwnHotel(user._id);
        if (hotel && hotel.name !== user.businessName) {
          hotel.name = user.businessName.slice(0, 120);
          await hotel.save();
        }
      }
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
      if (role === 'tourist') {
        user.verificationStatus = 'none';
      } else if (
        isProviderRole(role) &&
        !['verified', 'rejected', 'suspended'].includes(user.verificationStatus)
      ) {
        user.verificationStatus = hasSubmittedKyc(user) ? 'pending' : 'none';
      }
    }

    await user.save();
    res.json({ message: 'User updated', user: await serializeAdminUser(user) });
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
    const parsed = readSuspensionReason(req.body);
    if (parsed.error) return res.status(400).json({ message: parsed.error });
    user.verificationStatus = 'suspended';
    user.suspensionReason = parsed.reason;
    await user.save();
    await syncProviderListings(user, 'suspended');
    const suspendMessage = suspensionNotice(parsed.reason);
    await Notification.notify(user._id, {
      title: 'Account suspended',
      message: suspendMessage,
      type: 'system',
      link: '/profile',
    });
    emitToUser(user._id, 'account:status', {
      verificationStatus: 'suspended',
      verificationNotes: user.verificationNotes || '',
      suspensionReason: parsed.reason,
      title: 'Account suspended',
      message: suspendMessage,
    });
    await sendGenericEmail({
      to: user.email,
      name: user.name,
      subject: 'Your GhumDhim account has been suspended',
      title: 'Account suspended',
      text: `Hi ${user.name},\n\n${suspendMessage}\n\nYou can still sign in to view this notice and contact support.\n\n— GhumDhim Team`,
      bodyHtml: `<p>Hi ${escapeHtml(user.name)},</p><p>Your account has been suspended.</p><p><strong>Reason:</strong> ${escapeHtml(parsed.reason)}</p><p>You can still sign in to view this notice and contact support.</p>`,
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
    user.verificationStatus =
      isProviderRole(user.role) && hasSubmittedKyc(user) ? 'pending' : 'none';
    user.suspensionReason = '';
    await user.save();
    await syncProviderListings(user, user.verificationStatus);
    await Notification.notify(user._id, {
      title: 'Account reactivated',
      message: 'Your account has been reactivated. You can use GhumDhim again.',
      type: 'system',
      link: '/profile',
    });
    emitToUser(user._id, 'account:status', {
      verificationStatus: user.verificationStatus,
      verificationNotes: user.verificationNotes || '',
      suspensionReason: '',
      title: 'Account reactivated',
      message: 'Your account has been reactivated. You can use GhumDhim again.',
    });
    await sendGenericEmail({
      to: user.email,
      name: user.name,
      subject: 'Your GhumDhim account has been reactivated',
      title: 'Account reactivated',
      text: `Hi ${user.name},\n\nYour account has been reactivated. You can use GhumDhim again.\n\n— GhumDhim Team`,
      bodyHtml: `<p>Hi ${user.name},</p><p>Your account has been reactivated. You can use GhumDhim again.</p>`,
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

router.delete('/users/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (String(user._id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot delete your own account' });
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
          .json({ message: 'Cannot delete the last active admin' });
      }
    }

    const deleted = await deleteUserAccount(user._id);
    res.json({
      message: `${deleted.email} was deleted`,
      user: deleted,
    });
  } catch (error) {
    res
      .status(error.status || 500)
      .json({ message: error.message || 'Delete failed' });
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
      if (req.query.status === 'pending') {
        filter.$and = [KYC_SUBMITTED_MATCH];
      }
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
      const hotelOwnerIds = await hotelOwnerIdsMatching(q);
      if (hotelOwnerIds.length) filter.$or.push({ _id: { $in: hotelOwnerIds } });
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
            .sort({ createdAt: 1 })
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
        const serialized = serializeUser(u);
        if (u.role === 'hotel' && listing?.name) {
          serialized.businessName = listing.name;
        }
        return { ...serialized, listing };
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
    if (status === 'verified') {
      if (user.role === 'hotel') {
        const hotel = await findOwnHotel(user._id);
        const hotelName = String(hotel?.name || '').trim();
        if (hotelName) user.businessName = hotelName.slice(0, 120);
      }
      if (user.role === 'guide') {
        user.businessName = String(user.name || '').trim().slice(0, 120);
      }
      if (user.role === 'activity' && !String(user.businessName || '').trim()) {
        user.businessName = String(user.name || '').trim().slice(0, 120);
      }
      if (user.role === 'hotel' && !String(user.businessName || '').trim()) {
        return res.status(400).json({
          message: 'The hotel owner must add a hotel name before approval',
        });
      }
    }
    if (status === 'verified' && !isKycComplete(user)) {
      return res.status(400).json({
        message:
          'KYC Verify documents are required: citizenship photo and business document photo',
      });
    }

    let suspensionReason = '';
    if (status === 'suspended') {
      const parsed = readSuspensionReason(req.body);
      if (parsed.error) return res.status(400).json({ message: parsed.error });
      suspensionReason = parsed.reason;
      user.suspensionReason = suspensionReason;
    } else {
      user.suspensionReason = '';
    }
    user.verificationStatus = status;
    if (status === 'rejected') {
      const rejectionNote = String(
        req.body?.notes || req.body?.reason || ''
      ).trim();
      if (!rejectionNote) {
        return res.status(400).json({
          message: 'Add a rejection reason the provider will see',
        });
      }
      user.verificationNotes = rejectionNote;
    } else if (req.body?.notes !== undefined) {
      user.verificationNotes = String(req.body.notes || '').trim();
    }
    await user.save();
    await syncProviderListings(user, status);
    const statusMessage =
      status === 'suspended'
        ? suspensionNotice(suspensionReason)
        : status === 'rejected'
          ? `Your KYC was rejected. Reason: ${user.verificationNotes}`
          : `Your provider account is now: ${status}`;
    await Notification.notify(user._id, {
      title: status === 'suspended' ? 'Account suspended' : 'Verification update',
      message: statusMessage,
      type: status === 'suspended' ? 'system' : 'verification',
      link:
        user.role === 'hotel'
          ? '/hotel/kyc'
          : user.role === 'guide'
            ? '/guide/kyc'
            : '/provider/kyc',
    });
    emitToUser(user._id, 'account:status', {
      verificationStatus: status,
      verificationNotes: user.verificationNotes || '',
      suspensionReason: user.suspensionReason || '',
      title: status === 'suspended' ? 'Account suspended' : 'Verification update',
      message: statusMessage,
    });
    if (status === 'suspended') {
      await sendGenericEmail({
        to: user.email,
        name: user.name,
        subject: 'Your GhumDhim account has been suspended',
        title: 'Account suspended',
        text: `Hi ${user.name},\n\n${statusMessage}\n\nYou can still sign in to view this notice and contact support.\n\n— GhumDhim Team`,
        bodyHtml: `<p>Hi ${escapeHtml(user.name)},</p><p>Your account has been suspended.</p><p><strong>Reason:</strong> ${escapeHtml(suspensionReason)}</p><p>You can still sign in to view this notice and contact support.</p>`,
      });
    }
    await emitToAdmins('sidebar:update', { type: 'verifications' }).catch(() => {});
    res.json({
      message: `Provider marked ${status}`,
      user: await serializeAdminUser(user),
    });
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
        { legacyInvoiceNumber: new RegExp(q, 'i') },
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

router.get('/geocode', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) {
      return res.status(400).json({ message: 'Enter a place name to search' });
    }
    const items = await searchPlaces(q);
    if (!items.length) {
      return res.status(404).json({
        message: `No Nepal location found for "${q}"`,
      });
    }
    res.json({ items, best: items[0] });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not search location' });
  }
});

function slugifyDest(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

function uniqueImageList(list) {
  const seen = new Set();
  const out = [];
  for (const item of list || []) {
    const src = String(item || '').trim();
    if (!src || seen.has(src)) continue;
    seen.add(src);
    out.push(src);
  }
  return out;
}

function sanitizeAttractions(list) {
  return (Array.isArray(list) ? list : [])
    .map((item) => {
      const lat =
        item?.latitude === '' || item?.latitude == null
          ? null
          : Number(item.latitude);
      const lng =
        item?.longitude === '' || item?.longitude == null
          ? null
          : Number(item.longitude);
      return {
        name: String(item?.name || '').trim(),
        description: String(item?.description || '').trim(),
        image: String(item?.image || '').trim(),
        mapQuery: String(item?.mapQuery || '').trim(),
        latitude: Number.isFinite(lat) ? lat : null,
        longitude: Number.isFinite(lng) ? lng : null,
      };
    })
    .filter((item) => item.name);
}

async function pinDestination(dest, mapQuery) {
  const query =
    String(mapQuery || dest.mapQuery || '').trim() ||
    [dest.name, dest.region, dest.province, 'Nepal'].filter(Boolean).join(', ');
  const pin = await geocodePlace(query);
  if (!pin) {
    const error = new Error(`Could not find "${query}" on the map`);
    error.status = 400;
    throw error;
  }
  dest.mapQuery = query;
  dest.latitude = pin.latitude;
  dest.longitude = pin.longitude;
  return pin;
}

async function pinAttractions(list, destName) {
  const attractions = sanitizeAttractions(list);
  const pinned = [];
  for (const item of attractions) {
    const query =
      item.mapQuery ||
      [item.name, destName, 'Nepal'].filter(Boolean).join(', ');
    const pin = await geocodePlace(query);
    pinned.push({
      ...item,
      mapQuery: query,
      latitude: pin?.latitude ?? item.latitude,
      longitude: pin?.longitude ?? item.longitude,
    });
  }
  return pinned;
}

function applyDestinationImages(dest, { image, gallery } = {}) {
  const previousCover = String(dest.image || '').trim();
  if (image !== undefined) {
    const nextCover = String(image || '').trim();
    if (nextCover) dest.image = nextCover;
  }
  const cover = String(dest.image || '').trim();
  if (gallery !== undefined) {
    dest.gallery = uniqueImageList([cover, ...gallery]);
    return;
  }
  const current = uniqueImageList(dest.gallery || []).map((src) =>
    previousCover && src === previousCover ? cover : src
  );
  dest.gallery = uniqueImageList([cover, ...current]);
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

    const keys = [
      ...new Set(items.flatMap((d) => [d.name, d.slug]).filter(Boolean)),
    ];
    const countByDest = async (Model) => {
      if (!keys.length) return new Map();
      const rows = await Model.aggregate([
        { $match: { destination: { $in: keys } } },
        { $group: { _id: '$destination', count: { $sum: 1 } } },
      ]);
      return new Map(rows.map((row) => [row._id, row.count]));
    };
    const [hotelMap, activityMap, packageMap] = await Promise.all([
      countByDest(Hotel),
      countByDest(Activity),
      countByDest(Package),
    ]);
    const lookupCount = (map, dest) => {
      const names = [...new Set([dest.name, dest.slug].filter(Boolean))];
      return names.reduce((sum, key) => sum + (map.get(key) || 0), 0);
    };
    const enrichedItems = items.map((dest) => {
      const hotels = lookupCount(hotelMap, dest);
      const activities = lookupCount(activityMap, dest);
      const packages = lookupCount(packageMap, dest);
      return {
        ...dest,
        linkedCounts: {
          hotels,
          activities,
          packages,
          total: hotels + activities + packages,
        },
      };
    });

    res.json({
      items: enrichedItems,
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
        String(image || '').trim() ||
        'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=800',
      gallery: uniqueImageList([
        String(image || '').trim() ||
          'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=800',
        ...(Array.isArray(req.body.gallery) ? req.body.gallery : []),
      ]),
      latitude: null,
      longitude: null,
      mapQuery: String(req.body.mapQuery || '').trim(),
      estimatedDailyBudget:
        Number(estimatedDailyBudget) > 0 ? Number(estimatedDailyBudget) : null,
      isPopular: Boolean(req.body.isPopular),
      isFeatured: Boolean(req.body.isFeatured),
      attractions: [],
    });
    await pinDestination(dest, req.body.mapQuery);
    dest.attractions = await pinAttractions(req.body.attractions, dest.name);
    await dest.save();
    res.status(201).json({ message: 'Destination created', destination: dest });
  } catch (error) {
    res
      .status(error.status || 500)
      .json({ message: error.message || 'Create failed' });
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
      'name',
      'tagline',
      'description',
      'category',
      'region',
      'province',
      'slug',
      'mapQuery',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) dest[f] = req.body[f];
    }
    if (
      req.body.mapQuery !== undefined ||
      req.body.name !== undefined ||
      req.body.region !== undefined ||
      dest.latitude == null ||
      dest.longitude == null
    ) {
      await pinDestination(dest, req.body.mapQuery);
    }
    if (req.body.image !== undefined || req.body.gallery !== undefined) {
      applyDestinationImages(dest, {
        image: req.body.image,
        gallery: req.body.gallery,
      });
    }
    if (req.body.attractions !== undefined) {
      dest.attractions = await pinAttractions(req.body.attractions, dest.name);
    }
    if (req.body.attraction?.name) {
      dest.attractions = [
        ...(dest.attractions || []),
        ...sanitizeAttractions([req.body.attraction]),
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
        const [next] = sanitizeAttractions([
          {
            name:
              req.body.updateAttraction.name !== undefined
                ? req.body.updateAttraction.name
                : atr.name,
            description:
              req.body.updateAttraction.description !== undefined
                ? req.body.updateAttraction.description
                : atr.description,
            image:
              req.body.updateAttraction.image !== undefined
                ? req.body.updateAttraction.image
                : atr.image,
            latitude:
              req.body.updateAttraction.latitude !== undefined
                ? req.body.updateAttraction.latitude
                : atr.latitude,
            longitude:
              req.body.updateAttraction.longitude !== undefined
                ? req.body.updateAttraction.longitude
                : atr.longitude,
          },
        ]);
        if (next) {
          const [pinned] = await pinAttractions(
            [
              {
                ...next,
                mapQuery:
                  String(req.body.updateAttraction.mapQuery || next.mapQuery || '').trim() ||
                  [next.name, dest.name, 'Nepal'].filter(Boolean).join(', '),
              },
            ],
            dest.name
          );
          atr.name = pinned?.name || next.name;
          atr.description = pinned?.description ?? next.description;
          atr.image = pinned?.image ?? next.image;
          atr.mapQuery = pinned?.mapQuery || next.mapQuery;
          atr.latitude = pinned?.latitude ?? next.latitude;
          atr.longitude = pinned?.longitude ?? next.longitude;
        }
      }
    }
    await dest.save();
    res.json({ message: 'Destination updated', destination: dest });
  } catch (error) {
    res
      .status(error.status || 500)
      .json({ message: error.message || 'Update failed' });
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
    await emitToAdmins('sidebar:update', { type: 'reports' }).catch(() => {});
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

function supportLinkForOwner(role, ticketId) {
  if (role === 'activity') return `/provider/support/${ticketId}`;
  if (role === 'admin') return '/admin/support';
  return `/${role || 'tourist'}/support/${ticketId}`;
}

router.patch('/support/:id', async (req, res) => {
  try {
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    const previousStatus = ticket.status;
    const wasClosed = previousStatus === 'closed';
    if (req.body.status) ticket.status = req.body.status;
    if (req.body.priority) ticket.priority = req.body.priority;
    const replyBody = String(req.body.adminReply || '').trim();
    if (req.body.adminReply !== undefined) {
      ticket.adminReply = replyBody;
      if (replyBody) {
        ticket.replies.push({
          author: req.user._id,
          authorName: req.user.name || 'Support team',
          role: 'admin',
          body: replyBody.slice(0, 4000),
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
      req.body.adminReply !== undefined && replyBody.length > 0;
    const justClosed = ticket.status === 'closed' && !wasClosed;
    const justResolved =
      ticket.status === 'resolved' && previousStatus !== 'resolved';

    if (justClosed) {
      appendTicketClosedMessage(ticket, req.user);
    } else if (justResolved) {
      appendTicketResolvedMessage(ticket, req.user);
    }

    if ((replyJustAdded || justClosed || justResolved) && !ticket.accessToken) {
      ticket.accessToken = SupportTicket.createAccessToken();
    }

    await ticket.save();

    if (justClosed) {
      await notifyTicketClosed(ticket, replyJustAdded ? replyBody : '');
    } else if (justResolved) {
      await notifyTicketResolved(ticket, replyJustAdded ? replyBody : '');
    } else if (replyJustAdded) {
      if (ticket.user) {
        const owner = await User.findById(ticket.user).select('role').lean();
        await Notification.notify(ticket.user, {
          title: `Reply on ${ticketLabel(ticket)}`,
          message: `Admin replied to “${ticket.subject}”`,
          type: 'support',
          link: supportLinkForOwner(owner?.role, ticket._id),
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
            replyBody,
            status: ticket.status,
            category: ticket.category,
          });
        } catch (mailErr) {
          console.error('Ticket reply email failed:', mailErr.message);
        }
      }
    }

    const populated = await SupportTicket.findById(ticket._id)
      .populate('user', 'name email role avatar')
      .lean();
    await emitToAdmins('sidebar:update', { type: 'support' }).catch(() => {});
    res.json({
      message: justClosed
        ? 'Ticket closed'
        : justResolved
          ? 'Ticket resolved'
          : 'Ticket updated',
      ticket: populated,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

router.post('/support/:id/close', async (req, res) => {
  try {
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    const wasClosed = ticket.status === 'closed';
    ticket.status = 'closed';
    ticket.resolvedAt = new Date();
    if (!wasClosed) {
      appendTicketClosedMessage(ticket, req.user);
      if (!ticket.accessToken) {
        ticket.accessToken = SupportTicket.createAccessToken();
      }
    }
    await ticket.save();
    if (!wasClosed) await notifyTicketClosed(ticket);
    await emitToAdmins('sidebar:update', { type: 'support' }).catch(() => {});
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
    await emitToAdmins('sidebar:update', { type: 'contacts' }).catch(() => {});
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
    const { title, message, roles, link, sendEmail } = req.body;
    if (!title?.trim() || !message?.trim()) {
      return res.status(400).json({ message: 'Title and message required' });
    }
    const targetRoles = Array.isArray(roles)
      ? roles.filter((r) => ALL_ROLES.includes(r))
      : [];
    const filter = targetRoles.length ? { role: { $in: targetRoles } } : {};
    const users = await User.find(filter).select('_id name email');
    const shouldEmail = Boolean(sendEmail);

    const announcement = await Announcement.create({
      title: title.trim(),
      message: message.trim(),
      roles: targetRoles,
      link: String(link || '').trim(),
      status: 'active',
      audienceCount: users.length,
      sendEmail: shouldEmail,
      createdBy: req.user._id,
    });

    const viewLink = `/announcements/${announcement._id}`;
    if (users.length) {
      const created = await Notification.insertMany(
        users.map((u) => ({
          user: u._id,
          title: announcement.title,
          message: announcement.message,
          type: 'announcement',
          link: viewLink,
          meta: { announcementId: String(announcement._id) },
        }))
      );
      created.forEach((note) => {
        emitToUser(note.user, 'notification:new', note);
        emitToUser(note.user, 'sidebar:update', { type: 'announcement' });
        emitToUser(note.user, 'announcement:new', {
          id: String(announcement._id),
          title: announcement.title,
          message: announcement.message,
        });
      });
    }

    let emailedCount = 0;
    if (shouldEmail && users.length) {
      const results = await Promise.allSettled(
        users
          .filter((u) => u.email)
          .map((u) =>
            sendGenericEmail({
              to: u.email,
              name: u.name,
              subject: announcement.title,
              title: announcement.title,
              text: `Hi ${u.name},\n\n${announcement.message}\n\nOpen GhumDhim to read this announcement.\n\n— GhumDhim Team`,
              bodyHtml: `<p>Hi ${u.name},</p><p>${String(announcement.message).replace(/\n/g, '<br/>')}</p><p>Open GhumDhim to read the full announcement.</p>`,
            })
          )
      );
      emailedCount = results.filter(
        (r) => r.status === 'fulfilled' && r.value
      ).length;
      announcement.emailedCount = emailedCount;
      await announcement.save();
    }

    res.status(201).json({
      message: shouldEmail
        ? `Announcement sent to ${users.length} users and emailed to ${emailedCount}`
        : `Announcement sent to ${users.length} users`,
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
