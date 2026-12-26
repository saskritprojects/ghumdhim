import { Router } from 'express';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Package from '../models/Package.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { requireAuth, loadUser, requireRole } from '../utils/auth.js';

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

function serialize(type, doc) {
  return {
    id: String(doc._id),
    type,
    name: doc.name || 'Untitled',
    slug: doc.slug || '',
    image: doc.image || '',
    place: doc.destination || doc.location || '',
    listingStatus: doc.listingStatus || 'pending',
    verified: doc.verified !== false,
    owner: doc.owner
      ? {
          id: String(doc.owner._id || doc.owner),
          name: doc.owner.name || '',
          email: doc.owner.email || '',
          verificationStatus: doc.owner.verificationStatus || '',
        }
      : null,
    updatedAt: doc.updatedAt,
  };
}

router.get('/', async (req, res) => {
  try {
    const type = listingType(req.query.type);
    const status = String(req.query.status || '').toLowerCase();
    const q = String(req.query.q || '').trim();
    const types = type ? [type] : Object.keys(MODELS);
    const rows = [];

    for (const key of types) {
      const filter = {};
      if (STATUSES.includes(status)) filter.listingStatus = status;
      if (q) filter.name = { $regex: q, $options: 'i' };
      const items = await MODELS[key]
        .find(filter)
        .select(
          'name slug image destination location listingStatus verified owner updatedAt'
        )
        .populate('owner', 'name email verificationStatus')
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
    const status = String(req.body.listingStatus || '').toLowerCase();
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid listing status' });
    }
    const Model = MODELS[type];
    const listing = await Model.findById(req.params.id);
    if (!listing) return res.status(404).json({ message: 'Listing not found' });

    listing.listingStatus = status;
    if (type !== 'package') {
      if (status === 'approved') {
        const owner = listing.owner
          ? await User.findById(listing.owner).select('verificationStatus')
          : null;
        listing.verified = owner?.verificationStatus === 'verified';
      } else if (status === 'rejected' || status === 'suspended') {
        listing.verified = false;
      }
    }
    await listing.save();

    if (listing.owner) {
      await Notification.notify(listing.owner, {
        title: 'Listing status updated',
        message: `${listing.name} is now ${status}.`,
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
    res.json({ message: 'Listing updated', item: serialize(type, fresh) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not update listing' });
  }
});

export default router;
