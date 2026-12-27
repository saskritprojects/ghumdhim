import { Router } from 'express';
import Package from '../models/Package.js';
import { requireAuth, loadUser, requireRole, blockWritesIfSuspended } from '../utils/auth.js';
import { notifyAdmins } from '../utils/adminNotify.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('activity'), blockWritesIfSuspended);

function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

function parseList(value) {
  if (Array.isArray(value)) {
    return value.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(/[\n,]/)
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

function parseItinerary(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((row, index) => ({
      day: Number(row?.day) || index + 1,
      title: String(row?.title || '').trim(),
      summary: String(row?.summary || row?.description || '').trim(),
    }))
    .filter((row) => row.title || row.summary);
}

router.get('/', async (req, res) => {
  try {
    const items = await Package.find({ owner: req.user._id }).sort({
      updatedAt: -1,
    });
    res.json({ items });
  } catch {
    res.status(500).json({ message: 'Could not load packages' });
  }
});

router.post('/', async (req, res) => {
  try {
    const {
      name,
      destination,
      location,
      description,
      image,
      durationLabel,
      durationDays,
      price,
      maxTravellers,
      difficulty,
      badge,
      tripType,
      inclusions,
      exclusions,
      includedAccommodation,
      includedGuide,
      itinerary,
    } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({ message: 'Name required' });
    }
    if (!(Number(maxTravellers) > 0)) {
      return res.status(400).json({ message: 'Set package capacity' });
    }

    const days = Math.max(1, Number(durationDays) || 1);
    const label =
      durationLabel?.trim() ||
      (days === 1 ? '1 Day' : `${days} Days`);

    const pkg = await Package.create({
      slug: `${slugify(name)}-${Date.now().toString(36)}`,
      name: name.trim(),
      destination: destination || 'Kathmandu',
      location: location || destination || 'Nepal',
      description: description || '',
      image:
        image ||
        'https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=800',
      durationLabel: label,
      durationDays: days,
      price: Number(price) || 0,
      maxTravellers: Number(maxTravellers),
      difficulty: difficulty || 'Moderate',
      badge: badge || '',
      tripType: tripType || 'Adventure',
      inclusions: parseList(inclusions),
      exclusions: parseList(exclusions),
      includedAccommodation: includedAccommodation || '',
      includedGuide: includedGuide || '',
      itinerary: parseItinerary(itinerary),
      owner: req.user._id,
      listingStatus: 'pending',
    });

    await notifyAdmins({
      title: 'New listing pending',
      message: `${pkg.name} is waiting for listing review.`,
      type: 'verification',
      link: '/admin/listings',
    });
    res.status(201).json({ message: 'Package created', package: pkg });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Create failed' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const pkg = await Package.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!pkg) return res.status(404).json({ message: 'Not found' });

    const fields = [
      'name',
      'destination',
      'location',
      'description',
      'image',
      'durationLabel',
      'durationDays',
      'price',
      'maxTravellers',
      'difficulty',
      'badge',
      'tripType',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) pkg[f] = req.body[f];
    }
    if (req.body.maxTravellers !== undefined) {
      if (!(Number(req.body.maxTravellers) > 0)) {
        return res.status(400).json({ message: 'Set package capacity' });
      }
      pkg.maxTravellers = Number(req.body.maxTravellers);
    }
    if (req.body.inclusions !== undefined) {
      pkg.inclusions = parseList(req.body.inclusions);
    }
    if (req.body.exclusions !== undefined) {
      pkg.exclusions = parseList(req.body.exclusions);
    }
    if (req.body.includedAccommodation !== undefined) {
      pkg.includedAccommodation = String(req.body.includedAccommodation || '');
    }
    if (req.body.includedGuide !== undefined) {
      pkg.includedGuide = String(req.body.includedGuide || '');
    }
    if (req.body.itinerary !== undefined) {
      pkg.itinerary = parseItinerary(req.body.itinerary);
    }
    if (req.body.name && !req.body.slug) {
      pkg.slug = `${slugify(req.body.name)}-${pkg._id.toString().slice(-6)}`;
    }
    await pkg.save();
    res.json({ message: 'Updated', package: pkg });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const result = await Package.deleteOne({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!result.deletedCount) {
      return res.status(404).json({ message: 'Not found' });
    }
    res.json({ message: 'Deleted' });
  } catch {
    res.status(500).json({ message: 'Delete failed' });
  }
});

export default router;
