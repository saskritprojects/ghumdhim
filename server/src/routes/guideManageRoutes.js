import { Router } from 'express';
import Guide from '../models/Guide.js';
import Booking from '../models/Booking.js';
import CancellationPolicy from '../models/CancellationPolicy.js';
import { requireAuth, loadUser, requireRole, blockWritesIfSuspended } from '../utils/auth.js';
import { pinFromPlace } from '../services/weatherService.js';
import { emitToAdmins } from '../utils/adminNotify.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('guide'), blockWritesIfSuspended);

/** A guide account maps to exactly one listing; always resolve the original. */
function findOwnGuide(userId) {
  return Guide.findOne({ owner: userId }).sort({ createdAt: 1 });
}

router.get('/me', async (req, res) => {
  try {
    let guide = await findOwnGuide(req.user._id);
    if (!guide) {
      // Upsert so parallel dashboard requests cannot create two listings.
      guide = await Guide.findOneAndUpdate(
        { owner: req.user._id },
        {
          $setOnInsert: {
            slug: `guide-${req.user._id.toString().slice(-6)}`,
            name: req.user.name,
            title: req.user.businessName || 'Licensed Tour Guide',
            specialization: '',
            location: '',
            languages: [],
            experienceYears: 0,
            bio: 'Update your guide profile.',
            image:
              req.user.avatar ||
              'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?w=400',
            rating: 0,
            reviewCount: 0,
            dailyRate: null,
            owner: req.user._id,
            verified: req.user.verificationStatus === 'verified',
            listingStatus: 'pending',
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
      await emitToAdmins('sidebar:update', { type: 'listings' });
    }
    res.json({ guide, verificationStatus: req.user.verificationStatus });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load guide' });
  }
});

router.put('/me', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    if (!guide) return res.status(404).json({ message: 'Guide not found' });
    const fields = [
      'name',
      'title',
      'specialization',
      'location',
      'languages',
      'experienceYears',
      'bio',
      'image',
      'destinations',
      'dailyRate',
      'meetingPointDefault',
      'unavailableDates',
      'cancellationPolicy',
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

router.put('/availability', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    if (!guide) return res.status(404).json({ message: 'Guide not found' });
    guide.unavailableDates = req.body.unavailableDates || [];
    await guide.save();
    res.json({ message: 'Availability updated', guide });
  } catch {
    res.status(500).json({ message: 'Availability update failed' });
  }
});

router.put('/policy', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    if (!guide) return res.status(404).json({ message: 'Guide not found' });
    guide.cancellationPolicy = {
      ...(guide.cancellationPolicy?.toObject?.() || guide.cancellationPolicy || {}),
      ...req.body,
    };
    await guide.save();
    await CancellationPolicy.findOneAndUpdate(
      { owner: req.user._id, appliesTo: 'guide' },
      { owner: req.user._id, appliesTo: 'guide', ...guide.cancellationPolicy },
      { upsert: true }
    );
    res.json({ message: 'Policy saved', cancellationPolicy: guide.cancellationPolicy });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Policy failed' });
  }
});

router.get('/analytics', async (req, res) => {
  try {
    const guide = await findOwnGuide(req.user._id);
    if (!guide) return res.json({ stats: {} });
    const bookings = await Booking.find({ guide: guide._id });
    const completed = bookings.filter((b) => b.status === 'completed');
    const revenue = completed.reduce((s, b) => s + (b.totalAmount || 0), 0);

    const today = new Date();
    const in90 = new Date(today); in90.setDate(today.getDate() + 90);
    const unavailable = new Set(
      (guide.unavailableDates || []).map((d) => new Date(d).toDateString())
    );
    let availableDays = 0;
    for (let d = new Date(today); d <= in90; d.setDate(d.getDate() + 1)) {
      if (!unavailable.has(d.toDateString())) availableDays++;
    }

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

export default router;
