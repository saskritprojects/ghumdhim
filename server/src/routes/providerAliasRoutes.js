import { Router } from 'express';
import Booking from '../models/Booking.js';
import Activity from '../models/Activity.js';
import CancellationPolicy from '../models/CancellationPolicy.js';
import { requireAuth, loadUser, requireRole } from '../utils/auth.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('activity'));

function slugify(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60);
}

router.get('/bookings', async (req, res) => {
  try {
    const activities = await Activity.find({ owner: req.user._id }).select('_id');
    const ids = activities.map((a) => a._id);
    const items = await Booking.find({
      $or: [{ provider: req.user._id }, { activity: { $in: ids } }],
    })
      .populate('tourist', 'name email phone')
      .populate('activity', 'name')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ items });
  } catch {
    res.status(500).json({ message: 'Could not load bookings' });
  }
});

router.get('/activities', async (req, res) => {
  try {
    const items = await Activity.find({ owner: req.user._id }).sort({
      updatedAt: -1,
    });
    res.json({
      items,
      verificationStatus: req.user.verificationStatus,
    });
  } catch {
    res.status(500).json({ message: 'Could not load activities' });
  }
});

router.post('/activities', async (req, res) => {
  try {
    const { name, destination, location, price, category } = req.body;
    if (!name?.trim()) return res.status(400).json({ message: 'Name required' });
    const activity = await Activity.create({
      slug: `${slugify(name)}-${Date.now().toString(36)}`,
      name: name.trim(),
      destination: destination || 'Kathmandu',
      location: location || destination || 'Nepal',
      description: req.body.description || '',
      image:
        req.body.image ||
        'https://images.unsplash.com/photo-1551632811-561732d1e306?w=800',
      category: category || 'Adventure',
      difficulty: req.body.difficulty || 'Moderate',
      duration: req.body.duration || '4 hours',
      durationHours: req.body.durationHours || 4,
      price: Number(price) || 0,
      rating: 4.5,
      owner: req.user._id,
      verified: req.user.verificationStatus === 'verified',
      latitude:
        req.body.latitude !== undefined && req.body.latitude !== ''
          ? Number(req.body.latitude)
          : undefined,
      longitude:
        req.body.longitude !== undefined && req.body.longitude !== ''
          ? Number(req.body.longitude)
          : undefined,
      listingStatus:
        req.user.verificationStatus === 'verified' ? 'approved' : 'pending',
    });
    res.status(201).json({ activity });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Create failed' });
  }
});

router.get('/analytics', async (req, res) => {
  try {
    const activities = await Activity.find({ owner: req.user._id }).select('_id');
    const ids = activities.map((a) => a._id);
    const bookings = await Booking.find({ activity: { $in: ids } });
    res.json({
      stats: {
        activities: ids.length,
        bookings: bookings.length,
        completed: bookings.filter((b) => b.status === 'completed').length,
        revenue: bookings
          .filter((b) => ['confirmed', 'completed'].includes(b.status))
          .reduce((s, b) => s + (b.totalAmount || 0), 0),
      },
    });
  } catch {
    res.status(500).json({ message: 'Analytics failed' });
  }
});

router.put('/policy', async (req, res) => {
  try {
    await CancellationPolicy.findOneAndUpdate(
      { owner: req.user._id, appliesTo: 'activity' },
      { owner: req.user._id, appliesTo: 'activity', ...req.body, isActive: true },
      { upsert: true }
    );
    await Activity.updateMany(
      { owner: req.user._id },
      { $set: { cancellationPolicy: req.body } }
    );
    res.json({ message: 'Policy applied', cancellationPolicy: req.body });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Policy failed' });
  }
});

router.get('/policy', async (req, res) => {
  try {
    const policy = await CancellationPolicy.findOne({
      owner: req.user._id,
      appliesTo: 'activity',
    }).lean();
    res.json({ cancellationPolicy: policy || {} });
  } catch {
    res.status(500).json({ message: 'Could not load policy' });
  }
});

router.delete('/activities/:id', async (req, res) => {
  try {
    const result = await Activity.deleteOne({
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

router.put('/activities/:id', async (req, res) => {
  try {
    const activity = await Activity.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!activity) return res.status(404).json({ message: 'Not found' });
    const fields = [
      'name',
      'destination',
      'location',
      'description',
      'image',
      'category',
      'difficulty',
      'duration',
      'durationHours',
      'price',
      'maxParticipants',
      'latitude',
      'longitude',
      'capacityPerDate',
      'cancellationPolicy',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) activity[f] = req.body[f];
    }
    await activity.save();
    res.json({ message: 'Updated', activity });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

export default router;
