import { Router } from 'express';
import Booking from '../models/Booking.js';
import Guide from '../models/Guide.js';
import { requireAuth, loadUser, requireRole, blockWritesIfSuspended } from '../utils/auth.js';
import { pinFromPlace } from '../services/weatherService.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('guide'), blockWritesIfSuspended);

/** A guide account maps to exactly one listing; always resolve the original. */
function findOwnGuide(userId) {
  return Guide.findOne({ owner: userId }).sort({ createdAt: 1 });
}

router.get('/bookings', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    const filter = guide
      ? { $or: [{ provider: req.user._id }, { guide: guide._id }] }
      : { provider: req.user._id };
    const items = await Booking.find(filter)
      .populate('tourist', 'name email phone')
      .populate('guide', 'name')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ items });
  } catch {
    res.status(500).json({ message: 'Could not load bookings' });
  }
});

router.get('/availability', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    res.json({
      unavailableDates: guide?.unavailableDates || [],
      guide,
    });
  } catch {
    res.status(500).json({ message: 'Could not load availability' });
  }
});

router.put('/availability', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    if (!guide) return res.status(404).json({ message: 'Guide not found' });
    if (req.body.unavailableDates) {
      guide.unavailableDates = req.body.unavailableDates;
    } else if (req.body.date) {
      guide.unavailableDates.push(req.body.date);
    }
    await guide.save();
    res.json({ unavailableDates: guide.unavailableDates, guide });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

router.post('/availability', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    if (!guide) return res.status(404).json({ message: 'Guide not found' });
    if (req.body.date) guide.unavailableDates.push(req.body.date);
    if (req.body.unavailableDates) {
      guide.unavailableDates = req.body.unavailableDates;
    }
    await guide.save();
    res.json({ unavailableDates: guide.unavailableDates, guide });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

router.get('/analytics', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    if (!guide) return res.json({ stats: {} });
    const bookings = await Booking.find({ guide: guide._id });
    const completed = bookings.filter((b) => b.status === 'completed');
    const revenue = completed.reduce((s, b) => s + (b.totalAmount || 0), 0);

    // Count upcoming available days (next 90 days excluding unavailable dates)
    const today = new Date();
    const in90 = new Date(today); in90.setDate(today.getDate() + 90);
    const unavailable = new Set(
      (guide.unavailableDates || []).map((d) => new Date(d).toDateString())
    );
    let availableDays = 0;
    for (let d = new Date(today); d <= in90; d.setDate(d.getDate() + 1)) {
      if (!unavailable.has(d.toDateString())) availableDays++;
    }

    // Monthly booking aggregation (last 6 months)
    const monthly = await Booking.aggregate([
      { $match: { guide: guide._id } },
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
        bookings: bookings.length,
        totalBookings: bookings.length,
        completed: completed.length,
        pending: bookings.filter((b) => b.status === 'pending').length,
        revenue,
        earnings: revenue,
        rating: guide.rating,
        availableDays,
        monthly: monthly.reverse(),
      },
    });
  } catch {
    res.status(500).json({ message: 'Analytics failed' });
  }
});

router.get('/policy', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    res.json({ cancellationPolicy: guide?.cancellationPolicy || {} });
  } catch {
    res.status(500).json({ message: 'Could not load policy' });
  }
});

router.put('/policy', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    if (!guide) return res.status(404).json({ message: 'Guide not found' });
    guide.cancellationPolicy = {
      ...(guide.cancellationPolicy?.toObject?.() ||
        guide.cancellationPolicy ||
        {}),
      ...req.body,
    };
    await guide.save();
    res.json({
      message: 'Policy saved',
      cancellationPolicy: guide.cancellationPolicy,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Policy failed' });
  }
});

router.get('/me', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    res.json({ guide, verificationStatus: req.user.verificationStatus });
  } catch {
    res.status(500).json({ message: 'Could not load guide' });
  }
});

router.put('/me', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    if (!guide) return res.status(404).json({ message: 'Guide profile not found' });
    const fields = [
      'name',
      'title',
      'bio',
      'location',
      'languages',
      'specialization',
      'dailyRate',
      'experienceYears',
      'meetingPointDefault',
      'image',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) guide[f] = req.body[f];
    }
    const pin = await pinFromPlace(
      guide.meetingPointDefault,
      guide.location,
      guide.name
    );
    if (pin) {
      guide.latitude = pin.latitude;
      guide.longitude = pin.longitude;
    }
    await guide.save();
    res.json({ message: 'Guide updated', guide });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

export default router;
