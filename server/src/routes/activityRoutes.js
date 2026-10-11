import { Router } from 'express';
import Activity from '../models/Activity.js';
import { publicListingFilter } from '../utils/listingFilter.js';
import Booking from '../models/Booking.js';
import { isActivityAvailable } from '../services/booking/availability.js';
import { scoreActivities } from '../services/planning/scoreActivities.js';
import { enrichListingRecommendations } from '../services/ai/geminiPlanning.js';

const router = Router();

const CATEGORIES = [
  'Adventure',
  'Outdoor',
  'Culture',
  'Wellness',
  'Water Activities',
  'Wildlife',
  'Food & Drink',
  'Photography',
  'Family Friendly',
];

function mapActivity(activity) {
  return {
    id: activity.slug,
    _id: activity._id?.toString?.() || activity._id,
    name: activity.name,
    destination: activity.destination,
    location: activity.location,
    description: activity.description,
    image: activity.image,
    category: activity.category,
    difficulty: activity.difficulty,
    duration: activity.duration,
    durationHours: activity.durationHours,
    price: activity.price,
    rating: activity.rating,
    reviewCount: activity.reviewCount,
    isPopular: activity.isPopular,
    verified: activity.verified !== false,
  };
}

function mapActivityDetail(activity) {
  return {
    ...mapActivity(activity),
    gallery: [activity.image].filter(Boolean),
    latitude: activity.latitude ?? null,
    longitude: activity.longitude ?? null,
    maxParticipants: activity.maxParticipants ?? 20,
    owner: activity.owner || null,
    cancellationPolicy: activity.cancellationPolicy || null,
    highlights: [
      activity.difficulty ? `${activity.difficulty} difficulty` : null,
      activity.destination ? `Based in ${activity.destination}` : null,
      activity.category ? `${activity.category} activity` : null,
    ].filter(Boolean),
    includes: [
      'Local expert guidance',
      'Safety briefing',
      'Basic equipment (where applicable)',
    ],
    excludes: ['Personal expenses', 'Travel insurance', 'Meals unless stated'],
  };
}

router.get('/', async (req, res) => {
  try {
    const {
      q = '',
      destination,
      category,
      difficulty,
      minPrice,
      maxPrice,
      duration,
      sort = 'recommended',
      page = '1',
      limit = '12',
    } = req.query;

    const andParts = [publicListingFilter()];

    if (q.trim()) {
      andParts.push({
        $or: [
          { name: { $regex: q.trim(), $options: 'i' } },
          { destination: { $regex: q.trim(), $options: 'i' } },
          { location: { $regex: q.trim(), $options: 'i' } },
          { description: { $regex: q.trim(), $options: 'i' } },
        ],
      });
    }

    if (destination) {
      const list = String(destination)
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);
      if (list.length) andParts.push({ destination: { $in: list } });
    }

    if (category) {
      const list = String(category)
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);
      if (list.length) andParts.push({ category: { $in: list } });
    }

    if (difficulty) {
      const list = String(difficulty)
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);
      if (list.length) andParts.push({ difficulty: { $in: list } });
    }

    if (minPrice || maxPrice) {
      const price = {};
      if (minPrice) price.$gte = Number(minPrice);
      if (maxPrice) price.$lte = Number(maxPrice);
      andParts.push({ price });
    }

    if (duration) {
      const buckets = String(duration)
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);
      const hourFilters = [];
      if (buckets.includes('short')) hourFilters.push({ durationHours: { $lte: 3 } });
      if (buckets.includes('half')) {
        hourFilters.push({ durationHours: { $gt: 3, $lte: 6 } });
      }
      if (buckets.includes('full')) {
        hourFilters.push({ durationHours: { $gt: 6, $lte: 12 } });
      }
      if (buckets.includes('multi')) hourFilters.push({ durationHours: { $gt: 12 } });
      if (hourFilters.length) andParts.push({ $or: hourFilters });
    }

    const filter =
      andParts.length === 1 ? andParts[0] : { $and: andParts };

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(32, Math.max(1, Number(limit) || 12));
    const skip = (pageNum - 1) * limitNum;

    let sortQuery = { isPopular: -1, rating: -1 };
    if (sort === 'price_asc') sortQuery = { price: 1 };
    if (sort === 'price_desc') sortQuery = { price: -1 };
    if (sort === 'rating') sortQuery = { rating: -1 };
    if (sort === 'name') sortQuery = { name: 1 };

    const [items, total, destinationCounts, categoryCounts] = await Promise.all([
      Activity.find(filter).sort(sortQuery).skip(skip).limit(limitNum).lean(),
      Activity.countDocuments(filter),
      Activity.aggregate([
        { $group: { _id: '$destination', count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Activity.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.json({
      items: items.map(mapActivity),
      total,
      page: pageNum,
      pages: Math.max(1, Math.ceil(total / limitNum)),
      filters: {
        destinations: destinationCounts.map((d) => ({
          name: d._id,
          count: d.count,
        })),
        categories: CATEGORIES.map((name) => ({
          name,
          count: categoryCounts.find((c) => c._id === name)?.count || 0,
        })),
        difficulties: ['Easy', 'Moderate', 'Challenging', 'Extreme'],
        priceRange: { min: 500, max: 25000 },
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/popular', async (_req, res) => {
  try {
    const activities = await Activity.find({
      ...publicListingFilter(),
      isPopular: true,
    })
      .sort({ rating: -1, reviewCount: -1 })
      .limit(4)
      .lean();
    res.json(activities.map(mapActivity));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/recommend', async (req, res) => {
  try {
    const destination = req.query.destination || '';
    const budget = Number(req.query.budget) || 0;
    const days = Math.max(1, Number(req.query.days) || 3);
    const travellers = Math.max(1, Number(req.query.travellers) || 1);
    const interests = Array.isArray(req.query.interests)
      ? req.query.interests
      : String(req.query.interests || '')
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean);
    const month = req.query.month || '';

    const MONTHS = [
      'January',
      'February',
      'March',
      'April',
      'May',
      'June',
      'July',
      'August',
      'September',
      'October',
      'November',
      'December',
    ];
    const monthIndex = MONTHS.indexOf(month);
    const year = new Date().getFullYear();
    const checkIn =
      monthIndex >= 0 ? new Date(year, monthIndex, 1) : new Date();
    const checkOut = new Date(checkIn.getTime());
    checkOut.setDate(checkOut.getDate() + days);

    const filter = publicListingFilter();
    if (destination) {
      filter.destination = {
        $regex: String(destination).split(',')[0].trim(),
        $options: 'i',
      };
    }

    const items = await Activity.find(filter)
      .sort({ rating: -1, reviewCount: -1 })
      .lean();

    const activityIds = items.map((a) => a._id);
    const existingBookings = await Booking.find({
      type: 'activity',
      activity: { $in: activityIds },
      status: { $nin: ['rejected', 'cancelled'] },
      date: { $gte: checkIn, $lt: checkOut },
    }).lean();

    const availabilityById = {};
    for (const a of items) {
      const availability = isActivityAvailable(
        a,
        checkIn,
        travellers,
        existingBookings
      );
      availabilityById[String(a._id)] = availability?.ok === true;
    }

    const scoredList = await scoreActivities(items, {
      interests,
      budget,
      days,
    });

    const rescored = scoredList
      .map((scored) => {
        const a = scored.activity;
        return {
          ...a,
          score: scored.score,
          explanation: scored.explanation,
          available: Boolean(availabilityById[String(a._id)]),
          mlActive: scored.mlActive,
          mlProvider: scored.provider,
        };
      })
      .filter((x) => x.score != null);

    // Prefer available options if we have any; otherwise fallback to top scores.
    const availableOnes = rescored.filter((x) => x.available);
    const finalList =
      availableOnes.length > 0 ? availableOnes : rescored;

    finalList.sort((a, b) => b.score - a.score);
    const ranked = finalList.slice(0, 8).map((a) => ({
        ...mapActivity(a),
        score: a.score,
        explanation: a.explanation,
        mlActive: a.mlActive,
        mlProvider: a.mlProvider,
      }));
    const enriched = await enrichListingRecommendations(ranked, 'activity', {
      budgetNpr: budget,
      destination,
      days,
      travellers,
      interests,
      month,
    });
    res.json({
      items: enriched.items,
      aiMeta: { provider: enriched.provider, model: enriched.model },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/:slug', async (req, res) => {
  try {
    const activity = await Activity.findOne(
      publicListingFilter({ slug: req.params.slug })
    ).lean();
    if (!activity) {
      return res.status(404).json({ message: 'Activity not found' });
    }
    res.json(mapActivityDetail(activity));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
