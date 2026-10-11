import { Router } from 'express';
import Booking from '../models/Booking.js';
import Guide from '../models/Guide.js';
import { requireAuth, loadUser, requireRole } from '../utils/auth.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('guide'));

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
    res.json({
      stats: {
        totalBookings: bookings.length,
        completed: completed.length,
        pending: bookings.filter((b) => b.status === 'pending').length,
        earnings: completed.reduce((s, b) => s + (b.totalAmount || 0), 0),
        rating: guide.rating,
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
    await guide.save();
    res.json({ message: 'Guide updated', guide });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

export default router;
