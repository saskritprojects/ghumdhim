import { Router } from 'express';
import Review from '../models/Review.js';
import Booking from '../models/Booking.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Destination from '../models/Destination.js';
import { requireAuth, loadUser, requireRole } from '../utils/auth.js';
import { publicReviewMatch } from '../services/reviewStats.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const filter = publicReviewMatch();
    if (req.query.targetType) filter.targetType = req.query.targetType;
    if (req.query.targetId) filter.targetId = req.query.targetId;
    const items = await Review.find(filter)
      .populate('tourist', 'name avatar')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({ items });
  } catch {
    res.status(500).json({ message: 'Could not load reviews' });
  }
});

router.post('/', requireAuth, loadUser, requireRole('tourist'), async (req, res) => {
  try {
    const { targetType, targetId, rating, comment, bookingId } = req.body;
    if (!targetType || !targetId || !rating) {
      return res.status(400).json({ message: 'targetType, targetId, rating required' });
    }

    if (bookingId) {
      const booking = await Booking.findOne({
        _id: bookingId,
        tourist: req.user._id,
        status: 'completed',
      });
      if (!booking) {
        return res.status(400).json({
          message: 'You can only review after a completed booking',
        });
      }
    }

    const review = await Review.findOneAndUpdate(
      { tourist: req.user._id, targetType, targetId },
      {
        tourist: req.user._id,
        targetType,
        targetId,
        rating: Math.min(5, Math.max(1, Number(rating))),
        comment: comment || '',
        booking: bookingId || null,
      },
      { upsert: true, new: true }
    ).populate('tourist', 'name avatar');

    // Update aggregate ratings lightly
    const stats = await Review.aggregate([
      {
        $match: publicReviewMatch({
          targetType,
          targetId: review.targetId,
        }),
      },
      {
        $group: {
          _id: null,
          avg: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
    ]);
    if (stats[0]) {
      const avg = Math.round(stats[0].avg * 10) / 10;
      const count = stats[0].count;
      if (targetType === 'hotel') {
        await Hotel.findByIdAndUpdate(targetId, {
          rating: avg,
          reviewCount: count,
        });
      } else if (targetType === 'guide') {
        await Guide.findByIdAndUpdate(targetId, {
          rating: avg,
          reviewCount: count,
        });
      } else if (targetType === 'activity') {
        await Activity.findByIdAndUpdate(targetId, {
          rating: avg,
          reviewCount: count,
        });
      } else if (targetType === 'destination') {
        await Destination.findByIdAndUpdate(targetId, {
          rating: avg,
          reviewCount: count,
        });
      }
    }

    res.status(201).json({ message: 'Review saved', review });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Review failed' });
  }
});

export default router;
