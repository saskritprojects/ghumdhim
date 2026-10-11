import { Router } from 'express';
import Package from '../models/Package.js';

const router = Router();

const TRIP_TYPES = [
  'Adventure',
  'Cultural',
  'Nature & Scenic',
  'Family Friendly',
  'Honeymoon',
  'Luxury',
];

function mapPackage(pkg) {
  return {
    id: pkg.slug,
    _id: pkg._id?.toString?.() || pkg._id,
    name: pkg.name,
    destination: pkg.destination,
    location: pkg.location,
    description: pkg.description,
    image: pkg.image,
    tripType: pkg.tripType,
    badge: pkg.badge,
    difficulty: pkg.difficulty,
    durationLabel: pkg.durationLabel,
    durationDays: pkg.durationDays,
    price: pkg.price,
    rating: pkg.rating,
    reviewCount: pkg.reviewCount,
    isPopular: pkg.isPopular,
  };
}

function mapPackageDetail(pkg) {
  const days = Math.max(1, Number(pkg.durationDays) || 1);
  const storedItinerary = Array.isArray(pkg.itinerary) ? pkg.itinerary : [];
  const itinerary =
    storedItinerary.length > 0
      ? storedItinerary.map((row, i) => ({
          day: Number(row.day) || i + 1,
          title: row.title || `Day ${i + 1}`,
          summary: row.summary || '',
        }))
      : Array.from({ length: Math.min(days, 7) }, (_, i) => ({
          day: i + 1,
          title:
            i === 0
              ? `Arrival in ${pkg.destination}`
              : i === days - 1 || i === 6
                ? 'Departure / wrap-up'
                : `Explore ${pkg.destination} — Day ${i + 1}`,
          summary:
            i === 0
              ? 'Welcome briefing, settle in, and light orientation around the area.'
              : 'Guided experiences, free time, and local highlights based on the package theme.',
        }));

  const defaultInclusions = [
    'Accommodation as per package',
    'Selected guided activities',
    'Airport / local transfers (where applicable)',
    'Trip coordination support',
  ];
  const defaultExclusions = [
    'International flights',
    'Travel insurance',
    'Personal expenses & tips',
    'Meals not listed in the package',
  ];

  return {
    ...mapPackage(pkg),
    gallery: [pkg.image],
    inclusions:
      Array.isArray(pkg.inclusions) && pkg.inclusions.length
        ? pkg.inclusions
        : defaultInclusions,
    exclusions:
      Array.isArray(pkg.exclusions) && pkg.exclusions.length
        ? pkg.exclusions
        : defaultExclusions,
    includedAccommodation: pkg.includedAccommodation || '',
    includedGuide: pkg.includedGuide || '',
    listingStatus: pkg.listingStatus,
    itinerary,
  };
}

router.get('/:idOrSlug/availability', async (req, res) => {
  try {
    const key = req.params.idOrSlug;
    const startDate = req.query.startDate;
    let pkg = null;
    if (/^[a-f\d]{24}$/i.test(key)) {
      pkg = await Package.findOne({
        _id: key,
        listingStatus: 'approved',
      }).lean();
    }
    if (!pkg) {
      pkg = await Package.findOne({
        slug: key,
        listingStatus: 'approved',
      }).lean();
    }
    if (!pkg) {
      return res.status(404).json({
        available: false,
        message: 'Package not found',
      });
    }
    if (pkg.listingStatus && pkg.listingStatus !== 'approved') {
      return res.json({
        available: false,
        message: 'Package is not currently bookable',
        listingStatus: pkg.listingStatus,
      });
    }
    if (startDate) {
      const start = new Date(startDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (Number.isNaN(start.getTime()) || start < today) {
        return res.json({
          available: false,
          message: 'Start date must be today or later',
        });
      }
    }
    res.json({
      available: true,
      message: 'Package is available',
      packageId: pkg._id,
      name: pkg.name,
    });
  } catch (error) {
    res.status(500).json({
      available: false,
      message: error.message || 'Availability check failed',
    });
  }
});

router.get('/', async (req, res) => {
  try {
    const {
      q = '',
      destination,
      duration,
      tripType,
      minPrice,
      maxPrice,
      travelers,
      sort = 'recommended',
      page = '1',
      limit = '12',
    } = req.query;

    const andParts = [{ listingStatus: 'approved' }];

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

    if (tripType) {
      const list = String(tripType)
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      if (list.length) andParts.push({ tripType: { $in: list } });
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
      const dayFilters = [];
      for (const bucket of buckets) {
        if (bucket === '1-3') {
          dayFilters.push({ durationDays: { $gte: 1, $lte: 3 } });
        } else if (bucket === '4-7') {
          dayFilters.push({ durationDays: { $gte: 4, $lte: 7 } });
        } else if (bucket === '8-14') {
          dayFilters.push({ durationDays: { $gte: 8, $lte: 14 } });
        } else if (bucket === '15+') {
          dayFilters.push({ durationDays: { $gte: 15 } });
        } else {
          const exactDays = Number(String(bucket).replace(/\+$/, ''));
          if (Number.isFinite(exactDays) && exactDays > 0) {
            dayFilters.push({ durationDays: Math.round(exactDays) });
          }
        }
      }
      if (dayFilters.length) andParts.push({ $or: dayFilters });
    }

    const travelerCount = Number(String(travelers || '').replace(/\+$/, ''));
    if (Number.isFinite(travelerCount) && travelerCount > 0) {
      // Prefer packages that can accommodate the party (capacity fields when present)
      andParts.push({
        $or: [
          { maxTravellers: { $exists: false } },
          { maxTravellers: null },
          { maxTravellers: { $gte: Math.round(travelerCount) } },
          { capacity: { $gte: Math.round(travelerCount) } },
        ],
      });
    }

    const filter =
      andParts.length === 0
        ? {}
        : andParts.length === 1
          ? andParts[0]
          : { $and: andParts };

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(32, Math.max(1, Number(limit) || 12));
    const skip = (pageNum - 1) * limitNum;

    let sortQuery = { isPopular: -1, rating: -1 };
    if (sort === 'price_asc') sortQuery = { price: 1 };
    if (sort === 'price_desc') sortQuery = { price: -1 };
    if (sort === 'rating') sortQuery = { rating: -1 };
    if (sort === 'duration') sortQuery = { durationDays: 1 };
    if (sort === 'name') sortQuery = { name: 1 };

    const [items, total, destinationCounts, tripTypeCounts] = await Promise.all([
      Package.find(filter).sort(sortQuery).skip(skip).limit(limitNum).lean(),
      Package.countDocuments(filter),
      Package.aggregate([
        { $match: { listingStatus: 'approved' } },
        { $group: { _id: '$destination', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Package.aggregate([
        { $match: { listingStatus: 'approved' } },
        { $group: { _id: '$tripType', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.json({
      items: items.map(mapPackage),
      total,
      page: pageNum,
      pages: Math.max(1, Math.ceil(total / limitNum)),
      filters: {
        destinations: destinationCounts.map((d) => ({
          name: d._id,
          count: d.count,
        })),
        tripTypes: TRIP_TYPES.map((name) => ({
          name,
          count: tripTypeCounts.find((t) => t._id === name)?.count || 0,
        })),
        durations: [
          { id: '1-3', label: '1-3 Days' },
          { id: '4-7', label: '4-7 Days' },
          { id: '8-14', label: '8-14 Days' },
          { id: '15+', label: '15+ Days' },
        ],
        priceRange: { min: 1000, max: 150000 },
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/popular', async (_req, res) => {
  try {
    const packages = await Package.find({
      isPopular: true,
      listingStatus: 'approved',
    })
      .sort({ rating: -1, reviewCount: -1 })
      .limit(3)
      .lean();
    res.json(packages.map(mapPackage));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/:slug', async (req, res) => {
  try {
    const pkg = await Package.findOne({
      slug: req.params.slug,
      listingStatus: 'approved',
    }).lean();
    if (!pkg) {
      return res.status(404).json({ message: 'Package not found' });
    }
    res.json(mapPackageDetail(pkg));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
