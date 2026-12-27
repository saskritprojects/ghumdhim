import { Router } from 'express';
import Trip from '../models/Trip.js';
import Festival from '../models/Festival.js';
import Destination from '../models/Destination.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import { requireAuth, loadUser, requireRole, optionalAuth } from '../utils/auth.js';
import {
  recommend,
  generate,
  regenerate,
  withDayOneStartingLocation,
} from '../services/planning/index.js';
import { enrichPackingList } from '../services/ai/geminiPlanning.js';
import { streamTripSummary } from '../services/pdfDocuments.js';

const router = Router();

const PACKING_BASE = [
  'Passport / ID',
  'Comfortable walking shoes',
  'Reusable water bottle',
  'Sunscreen & hat',
  'Power bank',
  'Light rain jacket',
];

const DOC_BASE = [
  'Passport (6+ months validity)',
  'Visa / entry documents',
  'Travel insurance',
  'Hotel / guide booking confirmations',
  'Emergency contacts list',
];

function tripPrefsFromBody(body = {}, user = null) {
  const adults = Math.max(0, Number(body.adults) || 0);
  const children = Math.max(0, Number(body.children) || 0);
  const travellers =
    adults + children > 0
      ? adults + children
      : Number(body.travellers) || 1;
  const budgetPerPerson = Number(body.budgetPerPerson) || 0;
  const budget =
    Number(body.budget) ||
    (budgetPerPerson > 0 ? budgetPerPerson * travellers : 0);
  const split = body.budgetSplit || {};
  return {
    startingLocation: body.startingLocation || '',
    budget,
    budgetPerPerson,
    budgetSplit: {
      accommodation: Number(split.accommodation) || 0,
      transport: Number(split.transport) || 0,
      food: Number(split.food) || 0,
      activity: Number(split.activity) || 0,
    },
    days: Number(body.days) || 0,
    month: body.month || '',
    travellers,
    adults: adults || travellers,
    children,
    destinationIds: Array.isArray(body.destinationIds)
      ? body.destinationIds.map(String).filter(Boolean)
      : [],
    interests: body.interests || user?.interests || [],
    travelStyle: body.travelStyle || user?.travelStyle || '',
  };
}

function buildPacking(interests = [], month = '') {
  const items = [...PACKING_BASE];
  if (interests.includes('trekking') || interests.includes('adventure')) {
    items.push('Trekking poles', 'Layered clothing', 'Blister kit');
  }
  if (interests.includes('wildlife')) items.push('Binoculars', 'Neutral-colored clothes');
  if (/dec|jan|feb|winter/i.test(month)) items.push('Warm jacket', 'Gloves');
  if (/jun|jul|aug|monsoon/i.test(month)) items.push('Umbrella', 'Quick-dry clothes');
  return items.map((item) => ({ item, checked: false }));
}

router.post('/recommend', optionalAuth, async (req, res) => {
  try {
    const prefs = tripPrefsFromBody(req.body);
    const result = await recommend(prefs);
    res.json({ message: 'Recommendations ready', prefs, ...result });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Recommendation failed' });
  }
});

/** Custom package: tourist picks destination + optional hotel/guide/activities */
router.post('/custom', requireAuth, loadUser, requireRole('tourist'), async (req, res) => {
  try {
    const destinationId = req.body.destinationId;
    if (!destinationId) {
      return res.status(400).json({ message: 'destinationId required' });
    }
    const dest = /^[a-f\d]{24}$/i.test(String(destinationId))
      ? await Destination.findById(destinationId).lean()
      : await Destination.findOne({ slug: destinationId }).lean();
    if (!dest) return res.status(404).json({ message: 'Destination not found' });

    const daysCount = Number(req.body.days);
    const travellers = Number(req.body.travellers);
    if (!(daysCount > 0) || !(travellers > 0)) {
      return res.status(400).json({ message: 'days and travellers are required' });
    }
    const hotel = req.body.hotelId
      ? await Hotel.findById(req.body.hotelId).lean()
      : null;
    const guide = req.body.guideId
      ? await Guide.findById(req.body.guideId).lean()
      : null;
    const activityIds = Array.isArray(req.body.activityIds)
      ? req.body.activityIds
      : [];
    const activities = activityIds.length
      ? await Activity.find({ _id: { $in: activityIds } }).lean()
      : [];

    const guideDayRate = guide?.dailyRate || guide?.pricePerDay || 0;

    const days = [];
    for (let i = 0; i < daysCount; i += 1) {
      const items = [];
      if (i === 0 && hotel) {
        items.push({
          type: 'hotel',
          title: `Stay: ${hotel.name}`,
          cost: hotel.pricePerNight || 0,
          lat: hotel.latitude,
          lng: hotel.longitude,
          refId: hotel._id,
          refModel: 'Hotel',
        });
      }
      if (guide && i === 0) {
        items.push({
          type: 'guide',
          title: `Guide: ${guide.name}`,
          cost: guideDayRate,
          refId: guide._id,
          refModel: 'Guide',
        });
      }
      const act = activities[i % Math.max(activities.length, 1)];
      if (act && activities.length) {
        items.push({
          type: 'activity',
          title: act.name,
          cost: act.price || 0,
          lat: act.latitude,
          lng: act.longitude,
          refId: act._id,
          refModel: 'Activity',
        });
      }
      if (!items.length) {
        items.push({
          type: 'attraction',
          title: `Explore ${dest.name}`,
          location: dest.name,
          lat: dest.latitude,
          lng: dest.longitude,
        });
      }
      days.push({
        dayNumber: i + 1,
        destination: dest._id,
        destinationName: dest.name,
        items,
        notes: '',
      });
    }

    const hotelCost = hotel
      ? (hotel.pricePerNight || 0) * daysCount
      : 0;
    const guideCost = guide ? guideDayRate * daysCount : 0;
    const activityCost = activities.reduce((s, a) => s + (a.price || 0), 0);
    const total = hotelCost + guideCost + activityCost;
    const packing = await enrichPackingList(
      buildPacking(req.body.interests || [], req.body.month || ''),
      {
        month: req.body.month || '',
        days: daysCount,
        travellers,
        interests: req.body.interests || [],
        travelStyle: req.body.travelStyle || '',
      },
      [dest.name]
    );

    const trip = await Trip.create({
      tourist: req.user._id,
      title: req.body.title || `Custom package — ${dest.name}`,
      status: 'draft',
      prefs: {
        startingLocation: req.body.startingLocation || '',
        budget: Number(req.body.budget) || total,
        days: daysCount,
        month: req.body.month || '',
        travellers,
        interests: req.body.interests || [],
      },
      destinations: [dest._id],
      days,
      estimatedCosts: {
        hotel: hotelCost,
        guide: guideCost,
        activity: activityCost,
        transport: 0,
        food: 0,
        total,
      },
      packingChecklist: packing.checklist,
      documentChecklist: DOC_BASE.map((item) => ({ item, checked: false })),
      aiMeta: {
        packingProvider: packing.provider,
        model: packing.model || '',
      },
      travellersCount: travellers,
      groupNotes: req.body.groupNotes || '',
    });

    res.status(201).json({ message: 'Custom package saved', trip });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Custom package failed' });
  }
});

router.post('/generate', requireAuth, loadUser, requireRole('tourist'), async (req, res) => {
  try {
    const prefs = tripPrefsFromBody(req.body, req.user);

    const [result, packing] = await Promise.all([
      generate(prefs, {
        destinationIds:
          req.body.destinationIds?.length
            ? req.body.destinationIds
            : prefs.destinationIds || [],
        startDate: req.body.startDate || null,
        budgetMode: req.body.budgetMode || null,
      }),
      enrichPackingList(buildPacking(prefs.interests, prefs.month), prefs),
    ]);

    const overBudget =
      prefs.budget > 0 && result.estimatedCosts?.total > prefs.budget;

    const trip = await Trip.create({
      tourist: req.user._id,
      title:
        req.body.title ||
        `Nepal trip — ${prefs.days} days (${prefs.month || 'flexible'})`,
      status: 'draft',
      prefs,
      recommendedDestinations: result.recommendedDestinations || [],
      destinations: result.destinations || [],
      days: result.days || [],
      estimatedCosts: result.estimatedCosts || {},
      festivals: result.festivals || [],
      routeOrder: result.routeOrder || [],
      packingChecklist: packing.checklist,
      documentChecklist: DOC_BASE.map((item) => ({ item, checked: false })),
      aiMeta: {
        ...(result.aiMeta || {}),
        packingProvider: packing.provider,
        model: result.aiMeta?.model || packing.model || '',
      },
      travellersCount: prefs.travellers,
    });

    res.status(201).json({
      message: overBudget
        ? 'Itinerary generated — estimated cost exceeds your budget'
        : 'Itinerary generated',
      trip,
      feasibility: result.feasibility,
      budgetWarning: overBudget,
      aiMeta: trip.aiMeta,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message || 'Generation failed' });
  }
});

router.get('/', requireAuth, loadUser, requireRole('tourist'), async (req, res) => {
  try {
    const full = await Trip.find({ tourist: req.user._id })
      .sort({ updatedAt: -1 })
      .populate('destinations', 'name slug image')
      .lean();
    res.json({ items: full });
  } catch {
    res.status(500).json({ message: 'Could not load trips' });
  }
});

router.get('/mine', requireAuth, loadUser, requireRole('tourist'), async (req, res) => {
  try {
    const full = await Trip.find({ tourist: req.user._id })
      .sort({ updatedAt: -1 })
      .populate('destinations', 'name slug image')
      .lean();
    res.json({ items: full });
  } catch {
    res.status(500).json({ message: 'Could not load trips' });
  }
});

router.get(
  '/calendar/events',
  requireAuth,
  loadUser,
  requireRole('tourist'),
  async (req, res) => {
    try {
      const trips = await Trip.find({ tourist: req.user._id })
        .select('title status days prefs')
        .lean();
      const festivals = await Festival.find({}).limit(50).lean();
      const events = [];
      for (const trip of trips) {
        for (const day of trip.days || []) {
          if (day.date) {
            events.push({
              type: 'itinerary',
              title: `${trip.title} — Day ${day.dayNumber}`,
              date: day.date,
              tripId: trip._id,
            });
          }
        }
      }
      for (const f of festivals) {
        events.push({
          type: f.type,
          title: f.name,
          date: f.startDate,
          endDate: f.endDate,
        });
      }
      events.sort((a, b) => new Date(a.date) - new Date(b.date));
      res.json({ events });
    } catch {
      res.status(500).json({ message: 'Could not load calendar' });
    }
  }
);

router.get('/:id/summary.pdf', requireAuth, loadUser, async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id)
      .populate('destinations')
      .populate('festivals')
      .populate('days.destination')
      .lean();
    if (!trip) return res.status(404).json({ message: 'Trip not found' });
    if (
      String(trip.tourist) !== String(req.user._id) &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    for (const day of trip.days || []) {
      if (!day.destinationName) {
        day.destinationName = day.destination?.name || '';
      }
    }
    trip.days = withDayOneStartingLocation(trip.days || [], {
      startingLocation: trip.prefs?.startingLocation || '',
      travellers: trip.travellersCount || trip.prefs?.travellers || 1,
    });
    streamTripSummary(res, trip);
  } catch (error) {
    console.error('Trip PDF failed:', error.message);
    if (!res.headersSent) {
      res.status(500).json({ message: 'Could not generate trip PDF' });
    }
  }
});

router.get('/:id', requireAuth, loadUser, async (req, res) => {
  try {
    const trip = await Trip.findById(req.params.id)
      .populate('destinations')
      .populate('festivals')
      .populate('days.destination')
      .lean();
    if (!trip) return res.status(404).json({ message: 'Trip not found' });
    if (
      String(trip.tourist) !== String(req.user._id) &&
      req.user.role !== 'admin'
    ) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    for (const day of trip.days || []) {
      if (!day.destinationName) {
        day.destinationName = day.destination?.name || '';
      }
    }
    trip.days = withDayOneStartingLocation(trip.days || [], {
      startingLocation: trip.prefs?.startingLocation || '',
      travellers: trip.travellersCount || trip.prefs?.travellers || 1,
    });
    res.json({ trip });
  } catch {
    res.status(500).json({ message: 'Could not load trip' });
  }
});

router.patch('/:id', requireAuth, loadUser, requireRole('tourist'), async (req, res) => {
  try {
    const trip = await Trip.findOne({ _id: req.params.id, tourist: req.user._id });
    if (!trip) return res.status(404).json({ message: 'Trip not found' });

    const allow = [
      'title',
      'status',
      'days',
      'groupNotes',
      'travellersCount',
      'packingChecklist',
      'documentChecklist',
      'actualExpenses',
      'estimatedCosts',
      'prefs',
    ];
    for (const key of allow) {
      if (req.body[key] !== undefined) {
        if (key === 'prefs' && typeof req.body.prefs === 'object') {
          trip.prefs = { ...(trip.prefs?.toObject?.() || trip.prefs || {}), ...req.body.prefs };
        } else {
          trip[key] = req.body[key];
        }
      }
    }
    if (req.body.cacheOffline) trip.offlineCachedAt = new Date();
    await trip.save();
    res.json({ message: 'Trip updated', trip });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

router.post(
  '/:id/regenerate',
  requireAuth,
  loadUser,
  requireRole('tourist'),
  async (req, res) => {
    try {
      const trip = await Trip.findOne({
        _id: req.params.id,
        tourist: req.user._id,
      });
      if (!trip) return res.status(404).json({ message: 'Trip not found' });

      const result = await regenerate(trip.prefs, {
        destinationIds: trip.destinations.map(String),
        mode: req.body.mode || 'budget',
      });

      trip.days = result.days || [];
      trip.estimatedCosts = result.estimatedCosts || trip.estimatedCosts;
      trip.routeOrder = result.routeOrder || trip.routeOrder;
      trip.destinations = result.destinations || trip.destinations;
      trip.recommendedDestinations =
        result.recommendedDestinations || trip.recommendedDestinations;
      trip.aiMeta = {
        ...(trip.aiMeta?.toObject?.() || trip.aiMeta || {}),
        ...(result.aiMeta || {}),
      };
      await trip.save();

      res.json({
        message: 'Itinerary regenerated',
        trip,
        feasibility: result.feasibility,
      });
    } catch (error) {
      res.status(500).json({ message: error.message || 'Regenerate failed' });
    }
  }
);

router.post(
  '/:id/expenses',
  requireAuth,
  loadUser,
  requireRole('tourist'),
  async (req, res) => {
    try {
      const trip = await Trip.findOne({
        _id: req.params.id,
        tourist: req.user._id,
      });
      if (!trip) return res.status(404).json({ message: 'Trip not found' });
      const { date, category, amount, note } = req.body;
      trip.actualExpenses.push({
        date: date || new Date(),
        category: category || 'other',
        amount: Number(amount) || 0,
        note: note || '',
      });
      await trip.save();
      res.json({ message: 'Expense added', trip });
    } catch {
      res.status(500).json({ message: 'Could not add expense' });
    }
  }
);

router.delete('/:id', requireAuth, loadUser, requireRole('tourist'), async (req, res) => {
  try {
    const result = await Trip.deleteOne({
      _id: req.params.id,
      tourist: req.user._id,
    });
    if (!result.deletedCount) {
      return res.status(404).json({ message: 'Trip not found' });
    }
    res.json({ message: 'Trip deleted' });
  } catch {
    res.status(500).json({ message: 'Could not delete trip' });
  }
});

export default router;
