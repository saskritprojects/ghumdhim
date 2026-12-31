import { Router } from 'express';
import Destination from '../models/Destination.js';
import Activity from '../models/Activity.js';
import Hotel from '../models/Hotel.js';
import {
  applyLiveReviewStats,
  emptyReviewStats,
  reviewStatsMap,
} from '../services/reviewStats.js';
import { withDefaults } from '../seed/destinationDetails.js';
import { publicListingFilter, publicHotelFilter } from '../utils/listingFilter.js';
import {
  getSeasonalClimate,
  isInNepal,
  resolveCoords,
} from '../services/weatherService.js';
import { catalogDailyBudget } from '../services/nearbyPlaces.js';
import { getHomeContentDocs } from '../services/homeContent.js';

const router = Router();

async function realReviewStats(destinationId) {
  const statsMap = await reviewStatsMap('destination', [destinationId]);
  return statsMap.get(String(destinationId)) || emptyReviewStats();
}

function climateBestWindow(climate) {
  const best = (climate?.seasons || []).filter((season) => season.tone === 'best');
  if (!best.length) return { bestTime: '', bestMonths: [] };
  return {
    bestTime: best.map((season) => season.months).join(', '),
    bestMonths: [
      ...new Set(best.flatMap((season) => season.monthNumbers || [])),
    ],
  };
}

async function withLiveSeason(place) {
  const row = mapDestination(place);
  if (!(Number(row.estimatedDailyBudget) > 0)) {
    row.estimatedDailyBudget = await catalogDailyBudget(place.name);
  }
  try {
    const coords = await resolveCoords({
      lat: isInNepal(place.latitude, place.longitude) ? place.latitude : null,
      lng: isInNepal(place.latitude, place.longitude) ? place.longitude : null,
      place: place.mapQuery || `${place.name} Nepal`,
    });
    if (coords) {
      const climate = await getSeasonalClimate(coords.latitude, coords.longitude);
      const window = climateBestWindow(climate);
      row.bestTime = window.bestTime;
      row.bestMonths = window.bestMonths;
    }
  } catch {
    row.bestTime = '';
    row.bestMonths = [];
  }
  return row;
}

async function withCatalogBudget(place) {
  return withLiveSeason(place);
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
    bestTime: '',
    bestMonths: [],
    estimatedDailyBudget:
      Number(place.estimatedDailyBudget) > 0
        ? Number(place.estimatedDailyBudget)
        : null,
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
            mapQuery: a.mapQuery || '',
            latitude: a.latitude ?? null,
            longitude: a.longitude ?? null,
          }))
      : [],
    mapQuery: enriched.mapQuery,
  };
}

router.get('/popular', async (_req, res) => {
  try {
    const destinations = await getHomeContentDocs({
      type: 'destination',
      Model: Destination,
      flag: 'isPopular',
      sort: { name: 1 },
      limit: 9,
    });
    const live = await applyLiveReviewStats(destinations, 'destination');
    res.set('Cache-Control', 'no-store');
    res.json(await Promise.all(live.map((place) => withCatalogBudget(place))));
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
    const [rawActivities, rawHotels] = await Promise.all([
      Activity.find(
        publicListingFilter({
          $or: [
            { destination: { $regex: nameRegex } },
            { location: { $regex: nameRegex } },
          ],
        })
      )
        .sort({ rating: -1 })
        .limit(6)
        .lean(),
      Hotel.find(
        await publicHotelFilter({
          $or: [
            { destination: { $regex: nameRegex } },
            { location: { $regex: nameRegex } },
          ],
        })
      )
        .sort({ rating: -1 })
        .limit(4)
        .lean(),
    ]);
    const [activities, hotels] = await Promise.all([
      applyLiveReviewStats(rawActivities, 'activity'),
      applyLiveReviewStats(rawHotels, 'hotel'),
    ]);

    let seasons = [];
    let temperature = '';
    let climateSource = null;
    try {
      const coords = await resolveCoords({
        lat: isInNepal(place.latitude, place.longitude) ? place.latitude : null,
        lng: isInNepal(place.latitude, place.longitude) ? place.longitude : null,
        place: place.mapQuery || `${place.name} Nepal`,
      });
      if (coords) {
        const climate = await getSeasonalClimate(coords.latitude, coords.longitude);
        if (climate?.seasons?.length) {
          seasons = climate.seasons;
          climateSource = climate.source;
        }
        if (climate?.temperatureSummary) {
          temperature = climate.temperatureSummary;
        }
        const window = climateBestWindow(climate);
        detail.bestTime = window.bestTime;
        detail.bestMonths = window.bestMonths;
        if (detail.latitude == null) detail.latitude = coords.latitude;
        if (detail.longitude == null) detail.longitude = coords.longitude;
      }
    } catch {
      climateSource = null;
      detail.bestTime = '';
      detail.bestMonths = [];
    }

    const catalogBudget = await catalogDailyBudget(place.name);
    const estimatedDailyBudget =
      Number(place.estimatedDailyBudget) > 0
        ? Number(place.estimatedDailyBudget)
        : catalogBudget;

    res.set('Cache-Control', 'no-store');
    res.json({
      ...detail,
      seasons,
      temperature,
      climateSource,
      estimatedDailyBudget,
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
          reviewCount: a.reviewCount,
        })),
        hotels: hotels.map((h) => ({
          id: h.slug,
          name: h.name,
          image: h.image,
          location: h.location,
          pricePerNight: h.pricePerNight,
          rating: h.rating,
          reviewCount: h.reviewCount,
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

    const monthNum = Number(month);
    const filterByLiveMonth =
      month !== undefined &&
      month !== '' &&
      !Number.isNaN(monthNum) &&
      monthNum >= 1 &&
      monthNum <= 12;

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

    const query = Destination.find(filter).sort(sortQuery);
    const rawItems = filterByLiveMonth
      ? await query.lean()
      : await query.skip(skip).limit(limitNum).lean();
    const liveItems = await applyLiveReviewStats(rawItems, 'destination');
    let mappedItems = await Promise.all(
      liveItems.map((place) => withCatalogBudget(place))
    );
    if (filterByLiveMonth) {
      mappedItems = mappedItems.filter((place) =>
        (place.bestMonths || []).includes(monthNum)
      );
    }
    const total = filterByLiveMonth
      ? mappedItems.length
      : await Destination.countDocuments(filter);
    if (filterByLiveMonth) {
      mappedItems = mappedItems.slice(skip, skip + limitNum);
    }

    const provinceCounts = await Destination.aggregate([
      { $group: { _id: '$province', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    res.set('Cache-Control', 'no-store');
    res.json({
      items: mappedItems,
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
