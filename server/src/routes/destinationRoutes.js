import { Router } from 'express';
import Destination from '../models/Destination.js';
import Activity from '../models/Activity.js';
import Hotel from '../models/Hotel.js';
import Review from '../models/Review.js';
import { withDefaults } from '../seed/destinationDetails.js';

const router = Router();

async function realReviewStats(destinationId) {
  const rows = await Review.aggregate([
    {
      $match: {
        targetType: 'destination',
        targetId: destinationId,
      },
    },
    {
      $group: {
        _id: null,
        avg: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);
  const row = rows[0];
  if (!row || !row.count) {
    return { rating: 0, reviewCount: 0 };
  }
  return {
    rating: Math.round(Number(row.avg) * 10) / 10,
    reviewCount: Number(row.count),
  };
}

function mapDestination(place) {
  return {
    id: place.slug,
    _id: place._id?.toString?.() || place._id,
    name: place.name,
    tagline: place.tagline,
    description: place.description,
    category: place.category,
    region: place.region,
    province: place.province,
    popularFor: place.popularFor || [],
    tags: place.tags || [],
    bestTime: place.bestTime,
    bestMonths: place.bestMonths || [],
    estimatedDailyBudget: place.estimatedDailyBudget ?? 5000,
    elevation: place.elevation,
    image: place.image,
    isPopular: place.isPopular,
    rating: place.rating ?? 0,
    reviewCount: place.reviewCount ?? 0,
    latitude: place.latitude,
    longitude: place.longitude,
  };
}

function mapDetail(place) {
  const enriched = withDefaults(place);
  return {
    ...mapDestination(enriched),
    // Prefer live DB aggregates when provided by caller; never invent counts here.
    rating: place.rating ?? 0,
    reviewCount: place.reviewCount ?? 0,
    about: enriched.about,
    locationLabel: enriched.locationLabel,
    tags: enriched.tags || [],
    recommendedDays: enriched.recommendedDays,
    temperature: enriched.temperature,
    population: enriched.population,
    languages: enriched.languages,
    currency: enriched.currency,
    gallery: enriched.gallery || [enriched.image],
    whyVisit: enriched.whyVisit || [],
    seasons: enriched.seasons || [],
    highlights:
      Array.isArray(enriched.highlights) && enriched.highlights.length > 0
        ? enriched.highlights
        : [],
    attractions: Array.isArray(place.attractions)
      ? place.attractions
          .filter((a) => a?.name)
          .map((a) => ({
            id: a._id?.toString?.() || a._id || undefined,
            name: a.name,
            description: a.description || '',
            image: a.image || place.image || '',
            latitude: a.latitude ?? null,
            longitude: a.longitude ?? null,
          }))
      : [],
    mapQuery: enriched.mapQuery,
  };
}

router.get('/popular', async (_req, res) => {
  try {
    const destinations = await Destination.find({ isPopular: true })
      .sort({ name: 1 })
      .limit(8)
      .lean();
    res.json(destinations.map(mapDestination));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/:slug', async (req, res) => {
  try {
    const place = await Destination.findOne({ slug: req.params.slug }).lean();
    if (!place) {
      return res.status(404).json({ message: 'Destination not found' });
    }

    const stats = await realReviewStats(place._id);
    const detail = mapDetail({
      ...place,
      rating: stats.rating,
      reviewCount: stats.reviewCount,
    });

    const nameRegex = new RegExp(place.name.split(' ')[0], 'i');
    const [activities, hotels] = await Promise.all([
      Activity.find({
        $or: [
          { destination: { $regex: nameRegex } },
          { location: { $regex: nameRegex } },
        ],
      })
        .sort({ rating: -1 })
        .limit(6)
        .lean(),
      Hotel.find({
        $or: [
          { destination: { $regex: nameRegex } },
          { location: { $regex: nameRegex } },
        ],
      })
        .sort({ rating: -1 })
        .limit(4)
        .lean(),
    ]);

    res.json({
      ...detail,
      rating: stats.rating,
      reviewCount: stats.reviewCount,
      related: {
        activities: activities.map((a) => ({
          id: a.slug,
          name: a.name,
          image: a.image,
          category: a.category,
          location: a.location,
          price: a.price,
          rating: a.rating,
        })),
        hotels: hotels.map((h) => ({
          id: h.slug,
          name: h.name,
          image: h.image,
          location: h.location,
          pricePerNight: h.pricePerNight,
          rating: h.rating,
        })),
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const {
      q = '',
      province,
      popularFor,
      interest,
      category,
      maxBudget,
      month,
      sort = 'popular',
      page = '1',
      limit = '12',
    } = req.query;

    const filter = {};
    const andClauses = [];

    if (q.trim()) {
      filter.$or = [
        { name: { $regex: q.trim(), $options: 'i' } },
        { tagline: { $regex: q.trim(), $options: 'i' } },
        { description: { $regex: q.trim(), $options: 'i' } },
        { region: { $regex: q.trim(), $options: 'i' } },
      ];
    }

    if (province) {
      const provinces = String(province)
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      if (provinces.length) filter.province = { $in: provinces };
    }

    if (popularFor) {
      const tags = String(popularFor)
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      if (tags.length) filter.popularFor = { $in: tags };
    }

    const interestRaw = interest || '';
    if (interestRaw) {
      const interests = String(interestRaw)
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      if (interests.length) {
        andClauses.push({
          $or: [
            { popularFor: { $in: interests } },
            { tags: { $in: interests } },
          ],
        });
      }
    }

    if (category) {
      filter.category = category;
    }

    if (maxBudget !== undefined && maxBudget !== '') {
      const n = Number(maxBudget);
      if (!Number.isNaN(n)) {
        filter.estimatedDailyBudget = { $lte: n };
      }
    }

    if (month !== undefined && month !== '') {
      const m = Number(month);
      if (!Number.isNaN(m) && m >= 1 && m <= 12) {
        filter.bestMonths = m;
      }
    }

    if (andClauses.length) {
      filter.$and = [...(filter.$and || []), ...andClauses];
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(32, Math.max(1, Number(limit) || 16));
    const skip = (pageNum - 1) * limitNum;

    let sortQuery = { isPopular: -1, name: 1 };
    if (sort === 'name') sortQuery = { name: 1 };
    if (sort === 'newest') sortQuery = { createdAt: -1 };
    if (sort === 'budget') sortQuery = { estimatedDailyBudget: 1 };

    const [items, total] = await Promise.all([
      Destination.find(filter).sort(sortQuery).skip(skip).limit(limitNum).lean(),
      Destination.countDocuments(filter),
    ]);

    const provinceCounts = await Destination.aggregate([
      { $group: { _id: '$province', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    res.json({
      items: items.map(mapDestination),
      total,
      page: pageNum,
      pages: Math.max(1, Math.ceil(total / limitNum)),
      filters: {
        provinces: provinceCounts.map((p) => ({
          name: p._id,
          count: p.count,
        })),
        popularFor: [
          'Nature & Scenic Views',
          'Adventure',
          'Wildlife',
          'Culture & Heritage',
          'Trekking',
        ],
        months: [
          { value: 1, label: 'January' },
          { value: 2, label: 'February' },
          { value: 3, label: 'March' },
          { value: 4, label: 'April' },
          { value: 5, label: 'May' },
          { value: 6, label: 'June' },
          { value: 7, label: 'July' },
          { value: 8, label: 'August' },
          { value: 9, label: 'September' },
          { value: 10, label: 'October' },
          { value: 11, label: 'November' },
          { value: 12, label: 'December' },
        ],
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
