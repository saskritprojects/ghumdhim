import { Router } from 'express';
import Activity from '../models/Activity.js';
import Booking from '../models/Booking.js';
import CancellationPolicy from '../models/CancellationPolicy.js';
import { requireAuth, loadUser, requireRole, blockWritesIfSuspended } from '../utils/auth.js';
import { pinFromPlace } from '../services/weatherService.js';
import {
  applyActivityLists,
  normalizeActivityLines,
} from '../utils/activityLists.js';
import { inferActivityCategory } from '../utils/activityCategory.js';
import { normalizeTimeSlots } from '../utils/activitySlots.js';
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

router.get('/me', async (req, res) => {
  try {
    const items = await Activity.find({ owner: req.user._id }).sort({
      updatedAt: -1,
    });
    res.json({
      items,
      verificationStatus: req.user.verificationStatus,
      businessName: req.user.businessName,
    });
  } catch {
    res.status(500).json({ message: 'Could not load activities' });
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
      category,
      difficulty,
      duration,
      durationHours,
      price,
      maxParticipants,
    } = req.body;
    const resolvedCategory = inferActivityCategory(name, category);
    if (!name?.trim()) return res.status(400).json({ message: 'Name required' });
    if (!destination?.trim() || !location?.trim() || !duration?.trim()) {
      return res.status(400).json({
        message: 'Destination, location and duration are required',
      });
    }
    const slots = normalizeTimeSlots(req.body.timeSlots);
    if (!slots.length) {
      return res.status(400).json({ message: 'Add at least one time slot' });
    }
    if (!(Number(maxParticipants) > 0)) {
      return res.status(400).json({ message: 'Set max participants' });
    }

    const activity = await Activity.create({
      slug: `${slugify(name)}-${Date.now().toString(36)}`,
      name: name.trim(),
      destination: destination.trim(),
      location: location.trim(),
      description: description || '',
      image:
        image ||
        'https://images.unsplash.com/photo-1551632811-561732d1e306?w=800',
      category: resolvedCategory,
      difficulty: difficulty || undefined,
      duration: duration.trim(),
      durationHours: Number(durationHours) > 0 ? Number(durationHours) : null,
      price: Number(price) || 0,
      rating: 0,
      reviewCount: 0,
      owner: req.user._id,
      verified: req.user.verificationStatus === 'verified',
      maxParticipants: Number(maxParticipants),
      timeSlots: slots,
      highlights: normalizeActivityLines(req.body.highlights, 3),
      includes: normalizeActivityLines(req.body.includes, 3),
      excludes: normalizeActivityLines(req.body.excludes, 3),
      listingStatus: 'pending',
    });
    const pin = await pinFromPlace(activity.location, activity.destination, activity.name);
    if (pin) {
      activity.latitude = pin.latitude;
      activity.longitude = pin.longitude;
      await activity.save();
    }
    await notifyAdmins({
      title: 'New listing pending',
      message: `${activity.name} is waiting for listing review.`,
      type: 'verification',
      link: '/admin/listings',
    });
    res.status(201).json({ message: 'Activity created', activity });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Create failed' });
  }
});

router.get('/analytics', async (req, res) => {
  try {
    const activities = await Activity.find({ owner: req.user._id }).select('_id');
    const ids = activities.map((a) => a._id);
    const bookings = await Booking.find({ activity: { $in: ids } });
    const revenue = bookings
      .filter((b) => ['confirmed', 'completed'].includes(b.status))
      .reduce((s, b) => s + (b.totalAmount || 0), 0);

    const monthly = await Booking.aggregate([
      { $match: { activity: { $in: ids } } },
      {
        $group: {
          _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } },
          count: { $sum: 1 },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { '_id.y': -1, '_id.m': -1 } },
      { $limit: 6 },
    ]);

    res.json({
      stats: {
        activities: ids.length,
        bookings: bookings.length,
        completed: bookings.filter((b) => b.status === 'completed').length,
        revenue,
        monthly: monthly.reverse(),
      },
    });
  } catch {
    res.status(500).json({ message: 'Analytics failed' });
  }
});

router.put('/policy/default', async (req, res) => {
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
    res.json({ message: 'Policy applied to your activities' });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Policy failed' });
  }
});

router.put('/:id', async (req, res) => {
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
      'capacityPerDate',
      'cancellationPolicy',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) activity[f] = req.body[f];
    }
    if (req.body.timeSlots !== undefined) {
      const slots = normalizeTimeSlots(req.body.timeSlots);
      if (!slots.length) {
        return res.status(400).json({ message: 'Add at least one time slot' });
      }
      activity.timeSlots = slots;
    }
    if (req.body.maxParticipants !== undefined) {
      if (!(Number(req.body.maxParticipants) > 0)) {
        return res.status(400).json({ message: 'Set max participants' });
      }
      activity.maxParticipants = Number(req.body.maxParticipants);
    }
    applyActivityLists(activity, req.body);
    if (
      req.body.location !== undefined ||
      req.body.destination !== undefined ||
      req.body.name !== undefined ||
      activity.latitude == null ||
      activity.longitude == null
    ) {
      const pin = await pinFromPlace(
        activity.location,
        activity.destination,
        activity.name
      );
      if (pin) {
        activity.latitude = pin.latitude;
        activity.longitude = pin.longitude;
      }
    }
    await activity.save();
    res.json({ message: 'Updated', activity });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const result = await Activity.deleteOne({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!result.deletedCount) return res.status(404).json({ message: 'Not found' });
    res.json({ message: 'Deleted' });
  } catch {
    res.status(500).json({ message: 'Delete failed' });
  }
});

export default router;
