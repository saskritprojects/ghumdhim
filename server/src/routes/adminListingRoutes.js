import { Router } from 'express';
import mongoose from 'mongoose';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Package from '../models/Package.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { requireAuth, loadUser, requireRole } from '../utils/auth.js';
import { isCatalogListing } from '../utils/listingFilter.js';
import { isProviderKycReady } from '../utils/kyc.js';
import { emitToAdmins } from '../utils/adminNotify.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('admin'));

const MODELS = {
  hotel: Hotel,
  guide: Guide,
  activity: Activity,
  package: Package,
};

const STATUSES = ['pending', 'approved', 'rejected', 'suspended'];

function listingType(value) {
  const type = String(value || '').toLowerCase();
  return MODELS[type] ? type : '';
}

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serialize(type, doc) {
  const listingStatus = doc.listingStatus || 'pending';
  return {
    id: String(doc._id),
    type,
    name: doc.name || 'Untitled',
    slug: doc.slug || '',
    image: doc.image || (type === 'guide' ? doc.owner?.avatar || '' : ''),
    place: doc.destination || doc.location || '',
    listingStatus,
    statusBeforeHidden: doc.statusBeforeHidden || null,
    verified:
      type === 'package' ? listingStatus === 'approved' : Boolean(doc.verified),
    owner: doc.owner
      ? {
          id: String(doc.owner._id || doc.owner),
          name: doc.owner.name || '',
          email: doc.owner.email || '',
          verificationStatus: doc.owner.verificationStatus || '',
          avatar: doc.owner.avatar || '',
        }
      : null,
    updatedAt: doc.updatedAt,
  };
}

function statusFilter(status) {
  if (!STATUSES.includes(status)) return {};
  if (status === 'pending') {
    return {
      $or: [
        { listingStatus: 'pending' },
        { listingStatus: { $exists: false } },
        { listingStatus: null },
      ],
    };
  }
  return { listingStatus: status };
}

router.get('/', async (req, res) => {
  try {
    const type = listingType(req.query.type);
    const status = String(req.query.status || '').toLowerCase();
    const q = String(req.query.q || '').trim();
    const types = type ? [type] : Object.keys(MODELS);
    const rows = [];

    for (const key of types) {
      const filter = { ...statusFilter(status) };
      if (q) {
        const rx = { $regex: escapeRegex(q), $options: 'i' };
        filter.$and = [
          ...(filter.$or ? [{ $or: filter.$or }] : []),
          {
            $or: [{ name: rx }, { destination: rx }, { location: rx }],
          },
        ];
        delete filter.$or;
      }
      const items = await MODELS[key]
        .find(filter)
        .select(
          'name slug image destination location listingStatus statusBeforeHidden verified owner updatedAt'
        )
        .populate('owner', 'name email avatar verificationStatus')
        .sort({ updatedAt: -1 })
        .limit(200)
        .lean();
      rows.push(...items.map((item) => serialize(key, item)));
    }

    rows.sort(
      (a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)
    );
    res.json({ items: rows, total: rows.length });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load listings' });
  }
});

router.patch('/:type/:id', async (req, res) => {
  try {
    const type = listingType(req.params.type);
    if (!type) return res.status(400).json({ message: 'Unknown listing type' });
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Listing not found' });
    }
    let status = String(req.body?.listingStatus || '').toLowerCase();
    const unhide = req.body?.action === 'unhide';
    if (!unhide && !STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid listing status' });
    }
    const Model = MODELS[type];
    const listing = await Model.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    const previous = listing.listingStatus || 'pending';
    if (unhide) {
      if (previous !== 'suspended') {
        return res.status(400).json({ message: 'This listing is not hidden' });
      }
      status = ['pending', 'approved', 'rejected'].includes(listing.statusBeforeHidden)
        ? listing.statusBeforeHidden
        : 'approved';
    }
    if (status === 'suspended') {
      if (previous !== 'suspended') listing.statusBeforeHidden = previous;
    } else {
      listing.statusBeforeHidden = null;
    }
    listing.listingStatus = status;
    if (type !== 'package') {
      if (status === 'approved') {
        const owner = listing.owner
          ? await User.findById(listing.owner).select(
              'role verificationStatus kycCitizenshipPhoto kycBusinessPhoto kycBusinessDocType'
            )
          : null;
        listing.verified = isCatalogListing(type, listing.slug)
          ? true
          : isProviderKycReady(owner);
      } else {
        listing.verified = false;
      }
    }
    await listing.save();

    if (listing.owner) {
      await Notification.notify(listing.owner, {
        title: 'Listing status updated',
        message: `${listing.name} is now ${status === 'suspended' ? 'hidden' : status}.`,
        type: 'verification',
        link:
          type === 'hotel'
            ? '/hotel'
            : type === 'guide'
              ? '/guide'
              : '/provider',
      });
    }

    const fresh = await Model.findById(listing._id)
      .populate('owner', 'name email verificationStatus')
      .lean();
    await emitToAdmins('sidebar:update', { type: 'listings' });
    res.json({
      message: unhide
        ? 'Listing unhidden'
        : status === 'suspended'
          ? 'Listing hidden'
          : 'Listing updated',
      item: serialize(type, fresh),
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not update listing' });
  }
});

export default router;
