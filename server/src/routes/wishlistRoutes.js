import { Router } from 'express';
import Wishlist from '../models/Wishlist.js';
import Destination from '../models/Destination.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Package from '../models/Package.js';
import { requireAuth, loadUser, requireRole, blockWritesIfSuspended } from '../utils/auth.js';
import {
  applyLiveReviewStats,
  withoutPackageReviews,
} from '../services/reviewStats.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('tourist'), blockWritesIfSuspended);

function buildUrl(type, slug, itemId) {
  const key = slug || itemId;
  if (!key) return null;
  if (type === 'hotel') return `/hotels/${key}`;
  if (type === 'guide') return `/guides/${key}`;
  if (type === 'activity') return `/activities/${key}`;
  if (type === 'package') return `/packages/${key}`;
  return `/destinations/${key}`;
}

async function hydrateItems(items) {
  const result = [];
  for (const raw of items) {
    const item = raw.toObject?.() || raw;
    const type = item.itemType;
    let detail = null;

    if (type === 'destination') {
      detail = await Destination.findById(item.itemId)
        .select('name slug image region rating category')
        .lean();
    } else if (type === 'hotel') {
      detail = await Hotel.findById(item.itemId)
        .select('name slug image destination pricePerNight rating stars')
        .lean();
    } else if (type === 'guide') {
      detail = await Guide.findById(item.itemId)
        .select('name slug image location specialization dailyRate rating')
        .lean();
    } else if (type === 'activity') {
      detail = await Activity.findById(item.itemId)
        .select('name slug image destination price rating category duration')
        .lean();
    } else if (type === 'package') {
      detail = await Package.findById(item.itemId)
        .select('name slug image destination price rating duration')
        .lean();
    }

    if (detail) {
      if (type === 'package') {
        detail = withoutPackageReviews(detail);
      } else if (['destination', 'hotel', 'guide', 'activity'].includes(type)) {
        detail = await applyLiveReviewStats(detail, type);
      }
    }

    const id = String(item._id);
    const itemId = String(item.itemId);
    const slug = detail?.slug || null;
    const price =
      detail?.pricePerNight ??
      detail?.price ??
      detail?.dailyRate ??
      null;

    let subtitle = '';
    if (type === 'hotel') {
      subtitle = [
        detail?.destination,
        detail?.stars ? `${detail.stars}★` : null,
        price != null ? `NPR ${Number(price).toLocaleString()}/night` : null,
      ]
        .filter(Boolean)
        .join(' · ');
    } else if (type === 'guide') {
      subtitle = [
        detail?.specialization,
        detail?.location,
        price != null ? `NPR ${Number(price).toLocaleString()}/day` : null,
      ]
        .filter(Boolean)
        .join(' · ');
    } else if (type === 'activity' || type === 'package') {
      subtitle = [
        detail?.destination,
        detail?.category || detail?.duration,
        price != null ? `NPR ${Number(price).toLocaleString()}` : null,
      ]
        .filter(Boolean)
        .join(' · ');
    } else if (type === 'destination') {
      subtitle = [detail?.region, detail?.category].filter(Boolean).join(' · ');
    }

    result.push({
      id,
      _id: id,
      itemId,
      type,
      itemType: type,
      name: detail?.name || 'Unavailable item',
      title: detail?.name || 'Unavailable item',
      slug,
      image: detail?.image || null,
      rating: detail?.rating ?? null,
      price,
      destination: detail?.destination || detail?.region || null,
      location: detail?.location || null,
      subtitle,
      url: detail ? buildUrl(type, slug, itemId) : null,
      addedAt: item.addedAt || null,
      missing: !detail,
      detail: detail || null,
    });
  }
  return result;
}

router.get('/', async (req, res) => {
  try {
    let list = await Wishlist.findOne({ tourist: req.user._id });
    if (!list) {
      list = await Wishlist.create({ tourist: req.user._id, items: [] });
    }
    const items = await hydrateItems(list.items);
    // Newest first
    items.sort((a, b) => {
      const ta = a.addedAt ? new Date(a.addedAt).getTime() : 0;
      const tb = b.addedAt ? new Date(b.addedAt).getTime() : 0;
      return tb - ta;
    });
    res.json({
      items,
      total: items.length,
      counts: items.reduce(
        (acc, item) => {
          const key = item.type || 'other';
          acc[key] = (acc[key] || 0) + 1;
          acc.all = (acc.all || 0) + 1;
          return acc;
        },
        { all: 0 }
      ),
    });
  } catch {
    res.status(500).json({ message: 'Could not load wishlist' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { itemType, itemId } = req.body;
    if (!itemType || !itemId) {
      return res.status(400).json({ message: 'itemType and itemId required' });
    }
    let list = await Wishlist.findOne({ tourist: req.user._id });
    if (!list) list = await Wishlist.create({ tourist: req.user._id, items: [] });

    const exists = list.items.some(
      (i) => i.itemType === itemType && String(i.itemId) === String(itemId)
    );
    if (!exists) {
      list.items.push({ itemType, itemId, addedAt: new Date() });
      await list.save();
    }
    const items = await hydrateItems(list.items);
    res.status(201).json({
      message: exists ? 'Already in wishlist' : 'Added to wishlist',
      items,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Add failed' });
  }
});

router.post('/clear', async (req, res) => {
  try {
    const list = await Wishlist.findOne({ tourist: req.user._id });
    if (!list) return res.json({ message: 'Wishlist cleared', items: [] });
    list.items = [];
    await list.save();
    res.json({ message: 'Wishlist cleared', items: [] });
  } catch {
    res.status(500).json({ message: 'Could not clear wishlist' });
  }
});

router.delete('/:itemId', async (req, res) => {
  try {
    const list = await Wishlist.findOne({ tourist: req.user._id });
    if (!list) return res.json({ message: 'Empty', items: [] });
    const before = list.items.length;
    list.items = list.items.filter(
      (i) =>
        String(i._id) !== String(req.params.itemId) &&
        String(i.itemId) !== String(req.params.itemId)
    );
    await list.save();
    const items = await hydrateItems(list.items);
    res.json({
      message: before === list.items.length ? 'Item not found' : 'Removed',
      items,
    });
  } catch {
    res.status(500).json({ message: 'Remove failed' });
  }
});

export default router;
