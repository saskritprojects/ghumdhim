import { Router } from 'express';
import Guide, { SPECIALIZATIONS } from '../models/Guide.js';
import { publicListingFilter } from '../utils/listingFilter.js';
import Booking from '../models/Booking.js';
import { isGuideAvailable } from '../services/booking/availability.js';
import { startOfDay } from '../services/booking/dates.js';
import { expireUnpaidBookings } from '../services/booking/paymentExpiry.js';
import { scoreGuides } from '../services/planning/scoreGuides.js';
import { enrichListingRecommendations } from '../services/ai/geminiPlanning.js';
import { applyLiveReviewStats } from '../services/reviewStats.js';
import { publicCancellationPolicy } from '../utils/publicPolicy.js';
import { getHomeContentDocs } from '../services/homeContent.js';

const router = Router();

const SPECIALIZATION_LABELS = {
  Trekking: 'Trekking Guides',
  Cultural: 'Cultural Guides',
  Adventure: 'Adventure Guides',
  Wildlife: 'Wildlife Guides',
  City: 'City Guides',
  Photography: 'Photography Guides',
};

function listingImage(guide) {
  const ownerAvatar =
    guide.owner && typeof guide.owner === 'object' ? guide.owner.avatar : '';
  return String(guide.image || ownerAvatar || '').trim();
}

function mapGuide(guide) {
  const experienceYears = Number(guide.experienceYears) || 0;
  return {
    id: guide.slug,
    _id: guide._id?.toString?.() || guide._id,
    name: guide.name,
    title: guide.title,
    specialization: guide.specialization,
    location: guide.location,
    languages: guide.languages,
    experienceYears,
    bio: guide.bio,
    image: listingImage(guide),
    rating: guide.rating,
    reviewCount: guide.reviewCount,
    verified: guide.verified,
    isTopRated:
      Number(guide.reviewCount) >= 3 && Number(guide.rating) >= 4.5,
    dailyRate:
      Number(guide.dailyRate) > 0 ? Number(guide.dailyRate) : null,
    meetingPointDefault: guide.meetingPointDefault || '',
    cancellationPolicy: publicCancellationPolicy(guide.cancellationPolicy),
  };
}

function toUtcDayKey(value) {
  if (!value) return '';
  const raw = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function expandGuideBlockedDates(guide, bookings = []) {
  const unavailableSet = new Set();
  for (const d of guide?.unavailableDates || []) {
    const key = toUtcDayKey(d);
    if (key) unavailableSet.add(key);
  }

  const bookedSet = new Set();
  for (const b of bookings || []) {
    if (['rejected', 'cancelled'].includes(b?.status)) continue;
    const start = startOfDay(b.startDate);
    const end = startOfDay(b.endDate || b.startDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
    const cursor = new Date(start);
    let guard = 0;
    while (cursor <= end && guard < 366) {
      bookedSet.add(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      guard += 1;
    }
  }

  const unavailableDates = [...unavailableSet].sort();
  const bookedDates = [...bookedSet].sort();
  const blockedDates = [...new Set([...unavailableDates, ...bookedDates])].sort();
  return { unavailableDates, bookedDates, blockedDates };
}

function mapGuideDetail(guide, blockedInfo = null) {
  const availability = blockedInfo || expandGuideBlockedDates(guide, []);
  return {
    ...mapGuide(guide),
    gallery: [listingImage(guide)].filter(Boolean),
    latitude: guide.latitude ?? null,
    longitude: guide.longitude ?? null,
    owner:
      guide.owner && typeof guide.owner === 'object'
        ? guide.owner._id?.toString?.() || guide.owner._id || null
        : guide.owner || null,
    cancellationPolicy: publicCancellationPolicy(guide.cancellationPolicy),
    unavailableDates: availability.unavailableDates,
    bookedDates: availability.bookedDates,
    blockedDates: availability.blockedDates,
    specialties: [
      guide.specialization,
      ...(guide.languages || []).slice(0, 2).map((l) => `${l} speaking`),
    ],
  };
}

router.get('/', async (req, res) => {
  try {
    const {
      q = '',
      specialization,
      language,
      minExperience,
      maxPrice,
      minRating,
      sort = 'recommended',
      page = '1',
      limit = '9',
    } = req.query;

    const filter = publicListingFilter();

    if (q.trim()) {
      filter.$or = [
        { name: { $regex: q.trim(), $options: 'i' } },
        { title: { $regex: q.trim(), $options: 'i' } },
        { location: { $regex: q.trim(), $options: 'i' } },
        { specialization: { $regex: q.trim(), $options: 'i' } },
        { languages: { $elemMatch: { $regex: q.trim(), $options: 'i' } } },
        { bio: { $regex: q.trim(), $options: 'i' } },
      ];
    }

    if (specialization) {
      const list = String(specialization)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (list.length) filter.specialization = { $in: list };
    }

    if (language) {
      const langs = String(language)
        .split(',')
        .map((l) => l.trim())
        .filter(Boolean);
      if (langs.length === 1) {
        filter.languages = {
          $elemMatch: { $regex: langs[0], $options: 'i' },
        };
      } else if (langs.length > 1) {
        filter.languages = {
          $in: langs.map(
            (l) => new RegExp(`^${l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
          ),
        };
      }
    }

    if (minExperience !== undefined && minExperience !== '') {
      const n = Number(minExperience);
      if (!Number.isNaN(n)) filter.experienceYears = { $gte: n };
    }

    if (maxPrice !== undefined && maxPrice !== '') {
      const n = Number(maxPrice);
      if (!Number.isNaN(n)) filter.dailyRate = { ...(filter.dailyRate || {}), $lte: n };
    }

    if (minRating !== undefined && minRating !== '') {
      const n = Number(minRating);
      if (!Number.isNaN(n)) filter.rating = { $gte: n };
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(32, Math.max(1, Number(limit) || 9));
    const skip = (pageNum - 1) * limitNum;

    let sortQuery = { isTopRated: -1, rating: -1, reviewCount: -1 };
    if (sort === 'rating') sortQuery = { rating: -1, reviewCount: -1 };
    if (sort === 'experience') sortQuery = { experienceYears: -1 };
    if (sort === 'price_asc') sortQuery = { dailyRate: 1 };
    if (sort === 'price_desc') sortQuery = { dailyRate: -1 };
    if (sort === 'name') sortQuery = { name: 1 };

    const [items, total, specializationCounts] = await Promise.all([
      Guide.find(filter)
        .populate('owner', 'avatar')
        .sort(sortQuery)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Guide.countDocuments(filter),
      Guide.aggregate([
        { $group: { _id: '$specialization', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    const liveItems = await applyLiveReviewStats(items, 'guide');
    res.json({
      items: liveItems.map(mapGuide),
      total,
      page: pageNum,
      pages: Math.max(1, Math.ceil(total / limitNum)),
      filters: {
        specializations: SPECIALIZATIONS.map((name) => ({
          name,
          label: SPECIALIZATION_LABELS[name] || `${name} Guides`,
          count: specializationCounts.find((s) => s._id === name)?.count || 0,
        })),
        languages: ['English', 'Nepali', 'Hindi', 'Chinese', 'French', 'German'],
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/popular', async (_req, res) => {
  try {
    const guides = await getHomeContentDocs({
      type: 'guide',
      Model: Guide,
      baseQuery: publicListingFilter(),
      flag: 'isTopRated',
      populate: { path: 'owner', select: 'avatar' },
      sort: { reviewCount: -1, rating: -1, name: 1 },
      limit: 4,
    });
    res.set('Cache-Control', 'no-store');
    res.json((await applyLiveReviewStats(guides, 'guide')).map(mapGuide));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/recommend', async (req, res) => {
  try {
    const budget = Number(req.query.budget) || 0;
    const specialization = req.query.specialization || '';
    const language = req.query.language || '';
    const destinationId = req.query.destinationId || '';
    const interests = Array.isArray(req.query.interests)
      ? req.query.interests
      : String(req.query.interests || '')
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean);
    const days = Number(req.query.days) > 0 ? Number(req.query.days) : 0;
    const month = req.query.month || '';

    const INTEREST_TO_SPECIALIZATION = {
      trekking: 'Trekking',
      adventure: 'Adventure',
      nature: 'Adventure',
      wildlife: 'Wildlife',
      culture: 'Cultural',
      food: 'Cultural',
      photography: 'Photography',
      city: 'City',
    };

    const interestSpecializations = Array.from(
      new Set(
        interests
          .map((i) => String(i || '').toLowerCase().trim())
          .map((i) => INTEREST_TO_SPECIALIZATION[i])
          .filter(Boolean)
      )
    );

    const filter = publicListingFilter();
    if (specialization) filter.specialization = specialization;
    if (!specialization && interestSpecializations.length) {
      filter.specialization = { $in: interestSpecializations };
    }
    if (destinationId && String(destinationId).match(/^[a-f\d]{24}$/i)) {
      filter.destinations = { $in: [destinationId] };
    }
    if (language) {
      filter.languages = { $elemMatch: { $regex: language, $options: 'i' } };
    }
    if (budget > 0 && days > 0) {
      filter.dailyRate = { $lte: Math.round(budget / days) };
    }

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

    const items = await applyLiveReviewStats(
      await Guide.find(filter)
        .populate('owner', 'avatar')
        .sort({ rating: -1, dailyRate: 1 })
        .limit(12)
        .lean(),
      'guide'
    );

    const guideIds = items.map((g) => g._id);
    const existingBookings = await Booking.find({
      type: 'guide',
      guide: { $in: guideIds },
      status: { $nin: ['rejected', 'cancelled'] },
      startDate: { $lt: checkOut },
      endDate: { $gt: checkIn },
    }).lean();

    const bookingsByGuide = new Map();
    for (const b of existingBookings) {
      const key = String(b.guide);
      if (!bookingsByGuide.has(key)) bookingsByGuide.set(key, []);
      bookingsByGuide.get(key).push(b);
    }

    const availabilityById = {};
    for (const g of items) {
      const guideBookings = bookingsByGuide.get(String(g._id)) || [];
      const availability = isGuideAvailable(g, checkIn, checkOut, guideBookings);
      availabilityById[String(g._id)] = availability?.ok === true;
    }

    const scoredList = await scoreGuides(
      items,
      { budget, days, interests },
      availabilityById
    );

    const rescored = scoredList
      .map((scored) => {
        const g = scored.guide;
        return {
          ...mapGuide(g),
          score: scored.score,
          explanation: scored.explanation,
          available: Boolean(availabilityById[String(g._id)]),
          mlActive: scored.mlActive,
          mlProvider: scored.provider,
        };
      })
      .filter((x) => x.score != null);

    const availableOnes = rescored.filter((x) => x.available);
    const finalList = availableOnes.length > 0 ? availableOnes : rescored;
    finalList.sort((a, b) => b.score - a.score);

    const enriched = await enrichListingRecommendations(
      finalList.slice(0, 6),
      'tour guide',
      {
        budgetNpr: budget,
        days,
        month,
        interests,
        specialization,
        language,
      }
    );
    res.json({
      items: enriched.items,
      aiMeta: { provider: enriched.provider, model: enriched.model },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/:idOrSlug/availability', async (req, res) => {
  try {
    await expireUnpaidBookings().catch(() => {});
    const idOrSlug = String(req.params.idOrSlug || '').trim();
    const isObjectId = /^[a-f\d]{24}$/i.test(idOrSlug);
    const guide = await Guide.findOne(
      publicListingFilter(isObjectId ? { _id: idOrSlug } : { slug: idOrSlug })
    )
      .select('_id unavailableDates')
      .lean();
    if (!guide) {
      return res.status(404).json({ message: 'Guide not found' });
    }
    const bookings = await Booking.find({
      type: 'guide',
      guide: guide._id,
      status: { $nin: ['rejected', 'cancelled'] },
    })
      .select('startDate endDate status')
      .lean();
    res.json(expandGuideBlockedDates(guide, bookings));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/:slug', async (req, res) => {
  try {
    await expireUnpaidBookings().catch(() => {});
    const guide = await Guide.findOne(
      publicListingFilter({ slug: req.params.slug })
    )
      .populate('owner', 'avatar')
      .lean();
    if (!guide) {
      return res.status(404).json({ message: 'Guide not found' });
    }
    const bookings = await Booking.find({
      type: 'guide',
      guide: guide._id,
      status: { $nin: ['rejected', 'cancelled'] },
    })
      .select('startDate endDate status')
      .lean();
    const blockedInfo = expandGuideBlockedDates(guide, bookings);
    res.json(mapGuideDetail(await applyLiveReviewStats(guide, 'guide'), blockedInfo));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
