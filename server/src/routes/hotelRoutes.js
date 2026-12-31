import { Router } from 'express';
import Hotel from '../models/Hotel.js';
import HotelOffer from '../models/HotelOffer.js';
import { publicHotelFilter } from '../utils/listingFilter.js';
import Booking from '../models/Booking.js';
import { isRoomAvailable } from '../services/booking/availability.js';
import { scoreHotels } from '../services/planning/scoreHotels.js';
import { enrichListingRecommendations } from '../services/ai/geminiPlanning.js';
import { applyLiveReviewStats } from '../services/reviewStats.js';
import {
  applyOffersToHotel,
  expireStaleOffers,
  resolveActiveOffersForHotel,
} from '../services/offers/offerPricing.js';
import { nearbyFromCoords } from '../services/nearbyPlaces.js';
import { resolveCoords } from '../services/weatherService.js';
import { publicCancellationPolicy } from '../utils/publicPolicy.js';
import { getHomeContentDocs } from '../services/homeContent.js';

const router = Router();

async function livePriceRange(Model, field) {
  const [row] = await Model.aggregate([
    { $match: await publicHotelFilter() },
    {
      $group: {
        _id: null,
        min: { $min: `$${field}` },
        max: { $max: `$${field}` },
      },
    },
  ]);
  return {
    min: Number.isFinite(row?.min) ? row.min : null,
    max: Number.isFinite(row?.max) ? row.max : null,
  };
}

async function activeOfferHotelIds(now = new Date()) {
  return HotelOffer.distinct('hotel', {
    status: 'active',
    offerTill: { $gt: now },
  });
}

/** Active offers always rank first; then the caller's sort applies. */
async function findHotelsOfferFirst(filter, sortQuery, { skip = 0, limit = 16 } = {}) {
  await expireStaleOffers();
  const offerIds = await activeOfferHotelIds();
  const pipeline = [
    { $match: filter },
    {
      $addFields: {
        _offerRank: {
          $cond: [
            {
              $in: [
                '$_id',
                offerIds.length ? offerIds : [null],
              ],
            },
            0,
            1,
          ],
        },
      },
    },
    { $sort: { _offerRank: 1, ...sortQuery } },
    { $skip: skip },
    { $limit: limit },
    { $project: { _offerRank: 0 } },
  ];
  return Hotel.aggregate(pipeline);
}

function roomTypeLabels(hotel) {
  const rooms = hotel.rooms || [];
  const labels = rooms
    .map((room) => {
      const type = String(room?.type || '').trim();
      if (type && !/^double$/i.test(type)) return type;
      const name = String(room?.name || '');
      if (/deluxe/i.test(name)) return 'Deluxe';
      if (/standard/i.test(name)) return 'Standard';
      return name.replace(/\s*room\s*/i, '').trim() || type;
    })
    .filter(Boolean);
  return [...new Set(labels)];
}

function mapHotel(hotel, offerContext = null) {
  const ctx = offerContext || applyOffersToHotel(hotel, []);
  return {
    id: hotel.slug,
    _id: hotel._id?.toString?.() || hotel._id,
    name: hotel.name,
    destination: hotel.destination,
    location: hotel.location,
    description: hotel.description || '',
    image: hotel.image,
    pricePerNight: ctx.fromPrice,
    // Cards lead with the live offer; without one this is the same "from" rate.
    originalPrice: ctx.hotelPricing.originalPrice || hotel.pricePerNight,
    effectivePrice: ctx.hotelPricing.effectivePrice || ctx.fromPrice,
    discountPercentage: ctx.hotelPricing.discountPercentage || 0,
    hasActiveOffer: Boolean(ctx.hotelPricing.hasActiveOffer),
    offerTill: ctx.hotelPricing.offerTill || null,
    stars: hotel.stars,
    rating: hotel.rating,
    reviewCount: hotel.reviewCount,
    propertyType: hotel.propertyType,
    amenities: hotel.amenities || [],
    roomTypes: roomTypeLabels(hotel),
    isFeatured: hotel.isFeatured,
  };
}

function mapDetail(hotel, offers = []) {
  const ctx = applyOffersToHotel(hotel, offers);
  const gallery =
    Array.isArray(hotel.gallery) && hotel.gallery.length > 0
      ? hotel.gallery.filter(Boolean)
      : hotel.image
        ? [hotel.image]
        : [];

  return {
    ...mapHotel(hotel, ctx),
    about: hotel.about || hotel.description || '',
    gallery,
    highlights: Array.isArray(hotel.highlights) ? hotel.highlights.filter(Boolean) : [],
    nearby: Array.isArray(hotel.nearby) ? hotel.nearby.filter((n) => n?.name) : [],
    verified: hotel.verified !== false,
    rooms: ctx.rooms,
    cancellationPolicy: publicCancellationPolicy(hotel.cancellationPolicy),
    latitude: hotel.latitude ?? null,
    longitude: hotel.longitude ?? null,
    owner: hotel.owner || null,
  };
}

async function withLiveNearby(detail, hotel) {
  const coords = await resolveCoords({
    lat: hotel.latitude,
    lng: hotel.longitude,
    place: hotel.location || hotel.destination || hotel.name,
  });
  if (!coords) return { ...detail, nearby: [] };
  const nearby = await nearbyFromCoords({
    latitude: coords.latitude,
    longitude: coords.longitude,
    destination: hotel.destination,
    excludeId: hotel._id,
    excludeName: hotel.name,
  });
  return {
    ...detail,
    latitude: coords.latitude,
    longitude: coords.longitude,
    nearby,
  };
}

async function withOfferMaps(hotels = []) {
  await expireStaleOffers();
  const live = await applyLiveReviewStats(hotels, 'hotel');
  const enriched = await Promise.all(
    live.map(async (hotel) => {
      const offers = await resolveActiveOffersForHotel(hotel._id);
      return mapHotel(hotel, applyOffersToHotel(hotel, offers));
    })
  );
  return enriched;
}

router.get('/', async (req, res) => {
  try {
    const {
      q = '',
      destination,
      minPrice,
      maxPrice,
      stars,
      propertyType,
      amenities,
      roomType,
      availableFrom,
      availableTo,
      sort = 'recommended',
      page = '1',
      limit = '16',
    } = req.query;

    const filter = await publicHotelFilter();

    if (q.trim()) {
      filter.$or = [
        { name: { $regex: q.trim(), $options: 'i' } },
        { destination: { $regex: q.trim(), $options: 'i' } },
        { location: { $regex: q.trim(), $options: 'i' } },
        { description: { $regex: q.trim(), $options: 'i' } },
      ];
    }

    if (destination) {
      const list = String(destination)
        .split(',')
        .map((d) => d.trim())
        .filter(Boolean);
      if (list.length) filter.destination = { $in: list };
    }

    if (minPrice || maxPrice) {
      filter.pricePerNight = {};
      if (minPrice) filter.pricePerNight.$gte = Number(minPrice);
      if (maxPrice) filter.pricePerNight.$lte = Number(maxPrice);
    }

    if (stars) {
      const starList = String(stars)
        .split(',')
        .map((s) => Number(s))
        .filter((s) => s >= 1 && s <= 5);
      if (starList.length) filter.stars = { $in: starList };
    }

    if (propertyType) {
      const types = String(propertyType)
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      if (types.length) filter.propertyType = { $in: types };
    }

    if (amenities) {
      const list = String(amenities)
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);
      if (list.length) {
        filter.amenities = {
          $all: list.map(
            (a) =>
              new RegExp(
                `^${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
                'i'
              )
          ),
        };
      }
    }

    const roomTypes = roomType
      ? String(roomType)
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    // Optional stay-window filter: hotel has at least one room without blocked dates in range
    let stayStart = null;
    let stayEnd = null;
    if (availableFrom || availableTo) {
      const from = new Date(availableFrom || availableTo);
      const to = new Date(availableTo || availableFrom);
      if (!Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime())) {
        stayStart = from < to ? from : to;
        stayEnd = from < to ? to : from;
      }
    }

    if (roomTypes.length || stayStart) {
      const elem = {};
      if (roomTypes.length) elem.type = { $in: roomTypes };
      if (stayStart) {
        elem.$nor = [
          {
            blockedDates: {
              $elemMatch: {
                $gte: stayStart,
                $lte: stayEnd,
              },
            },
          },
        ];
      }
      filter.rooms = { $elemMatch: elem };
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(32, Math.max(1, Number(limit) || 16));
    const skip = (pageNum - 1) * limitNum;

    let sortQuery = { isFeatured: -1, rating: -1 };
    if (sort === 'price_asc') sortQuery = { pricePerNight: 1 };
    if (sort === 'price_desc') sortQuery = { pricePerNight: -1 };
    if (sort === 'rating') sortQuery = { rating: -1 };
    if (sort === 'name') sortQuery = { name: 1 };

    const [items, total, destinationCounts] = await Promise.all([
      findHotelsOfferFirst(filter, sortQuery, {
        skip,
        limit: limitNum,
      }),
      Hotel.countDocuments(filter),
      Hotel.aggregate([
        { $group: { _id: '$destination', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.json({
      items: await withOfferMaps(items),
      total,
      page: pageNum,
      pages: Math.max(1, Math.ceil(total / limitNum)),
      filters: {
        destinations: destinationCounts.map((d) => ({
          name: d._id,
          count: d.count,
        })),
        propertyTypes: [
          'Hotel',
          'Resort',
          'Boutique Hotel',
          'Guest House',
          'Homestay',
        ],
        amenities: ['WiFi', 'Parking', 'Breakfast', 'Pool', 'Hot water', 'AC'],
        roomTypes: [
          'Standard',
          'Single',
          'Double',
          'Twin',
          'Deluxe',
          'Suite',
          'Family',
          'Dorm',
        ],
        priceRange: await livePriceRange(Hotel, 'pricePerNight'),
      },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/popular', async (_req, res) => {
  try {
    const hotels = await getHomeContentDocs({
      type: 'hotel',
      Model: Hotel,
      baseQuery: await publicHotelFilter(),
      flag: 'isFeatured',
      sort: { rating: -1, reviewCount: -1, name: 1 },
      limit: 4,
    });
    res.set('Cache-Control', 'no-store');
    res.json(await withOfferMaps(hotels));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

/** Hotels with a live room offer — for the home “Offers for You” rail. */
router.get('/offers', async (req, res) => {
  try {
    await expireStaleOffers();
    const offerIds = await activeOfferHotelIds();
    if (!offerIds.length) return res.json([]);

    const limit = Math.min(24, Math.max(1, Number(req.query.limit) || 16));
    const hotels = await Hotel.find({
      ...(await publicHotelFilter()),
      _id: { $in: offerIds },
    })
      .sort({ rating: -1, reviewCount: -1 })
      .limit(limit)
      .lean();

    res.json(await withOfferMaps(hotels));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.get('/recommend', async (req, res) => {
  try {
    const budget = Number(req.query.budget) || 0;
    const destination = req.query.destination || '';
    const days = Number(req.query.days) > 0 ? Number(req.query.days) : 0;
    const month = req.query.month || '';
    const travellers = Number(req.query.travellers) > 0 ? Number(req.query.travellers) : 0;
    const filter = await publicHotelFilter();
    if (destination) {
      filter.destination = { $regex: String(destination).split(',')[0].trim(), $options: 'i' };
    }
    if (budget > 0 && days > 0) {
      filter.pricePerNight = { $lte: Math.round(budget / days) };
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
      await Hotel.find(filter)
        .sort({ rating: -1, pricePerNight: 1 })
        .limit(12)
        .lean(),
      'hotel'
    );

    const hotelIds = items.map((h) => h._id);
    const existingBookings = await Booking.find({
      type: 'hotel',
      hotel: { $in: hotelIds },
      status: { $nin: ['rejected', 'cancelled'] },
      checkIn: { $lt: checkOut },
      checkOut: { $gt: checkIn },
    }).lean();

    const bookingsByHotel = new Map();
    for (const b of existingBookings) {
      const key = String(b.hotel);
      if (!bookingsByHotel.has(key)) bookingsByHotel.set(key, []);
      bookingsByHotel.get(key).push(b);
    }

    const availabilityById = {};
    for (const h of items) {
      const hotelBookings = bookingsByHotel.get(String(h._id)) || [];
      const rooms = h.rooms || [];
      let available = false;
      for (const room of rooms) {
        const check = isRoomAvailable(
          h,
          room._id,
          checkIn,
          checkOut,
          hotelBookings
        );
        if (check?.ok) {
          available = true;
          break;
        }
      }
      availabilityById[String(h._id)] = available;
    }

    const scoredList = await scoreHotels(
      items,
      { budget, days, travelStyle: req.query.travelStyle || '' },
      availabilityById
    );

    const rescored = scoredList
      .map((scored) => {
        const h = scored.hotel;
        const available = Boolean(availabilityById[String(h._id)]);
        return {
          ...mapHotel(h),
          score: scored.score,
          explanation: budget
            ? `${scored.explanation} · Trip budget NPR ${budget.toLocaleString()}`
            : scored.explanation,
          available,
          mlActive: scored.mlActive,
          mlProvider: scored.provider,
        };
      })
      .filter((x) => x.score != null);

    const availableOnes = rescored.filter((x) => x.available);
    const finalList = availableOnes.length > 0 ? availableOnes : rescored;
    finalList.sort((a, b) => b.score - a.score);

    const ranked = finalList.slice(0, 6).map((h) => {
        const { available, ...rest } = h;
        return rest;
      });
    const enriched = await enrichListingRecommendations(ranked, 'hotel', {
      budgetNpr: budget,
      destination,
      days,
      month,
      travellers,
      travelStyle: req.query.travelStyle || '',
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
    await expireStaleOffers();
    const hotel = await Hotel.findOne(
      await publicHotelFilter({ slug: req.params.slug })
    ).lean();
    if (!hotel) {
      return res.status(404).json({ message: 'Hotel not found' });
    }
    const offers = await resolveActiveOffersForHotel(hotel._id);
    const live = await applyLiveReviewStats(hotel, 'hotel');
    res.json(await withLiveNearby(mapDetail(live, offers), live));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
