import Destination from '../../models/Destination.js';
import Hotel from '../../models/Hotel.js';
import Activity from '../../models/Activity.js';
import Festival from '../../models/Festival.js';
import { scoreDestinations } from './scoreDestinations.js';
import { checkFeasibility } from './feasibility.js';
import { optimizeRoute } from './routeOptimize.js';
import {
  generateItinerary,
  withDayOneStartingLocation,
} from './generateItinerary.js';
import { geocodePlace } from '../weatherService.js';
import { publicListingFilter, publicHotelFilter } from '../../utils/listingFilter.js';
import {
  enrichDestinationRecommendations,
  enrichItineraryDays,
} from '../ai/geminiPlanning.js';

/**
 * Recommend destinations for given preferences.
 */
export async function recommend(prefs = {}, options = {}) {
  const destinations = await Destination.find({}).lean();
  const scored = await scoreDestinations(destinations, prefs);
  const preferred = (prefs.destinationIds || []).map(String);
  const ranked = preferred.length
    ? [
        ...scored.filter((row) => preferred.includes(String(row.destination))),
        ...scored.filter((row) => !preferred.includes(String(row.destination))),
      ]
    : scored;
  const top = ranked.slice(0, 8);

  const selected = (
    preferred.length
      ? ranked.filter((row) => preferred.includes(String(row.destination)))
      : top
  )
    .slice(0, Math.min(3, preferred.length || top.length))
    .map((s) => s.destinationDoc);
  const feasibility = checkFeasibility({
    destinations: selected,
    days: prefs.days,
    budget: prefs.budget,
  });

  const recommendations = top.map(
    ({
      destination,
      score,
      explanation,
      destinationDoc,
      mlActive,
      mlProbability,
      provider,
    }) => ({
      destination,
      name: destinationDoc?.name,
      slug: destinationDoc?.slug,
      score,
      explanation,
      estimatedDailyBudget: destinationDoc?.estimatedDailyBudget,
      category: destinationDoc?.category,
      image: destinationDoc?.image,
      region: destinationDoc?.region,
      province: destinationDoc?.province,
      latitude: destinationDoc?.latitude,
      longitude: destinationDoc?.longitude,
      mlActive: Boolean(mlActive),
      mlProbability: mlProbability ?? null,
      provider: provider || (mlActive ? 'python-ml' : 'rules'),
    })
  );
  const enriched =
    options.ai === false
      ? { recommendations, provider: 'rules', model: null }
      : await enrichDestinationRecommendations(recommendations, prefs);

  const mlUsed = recommendations.some((r) => r.mlActive);
  return {
    recommendations: enriched.recommendations,
    feasibility,
    aiMeta: {
      recommendationProvider: enriched.provider,
      model: enriched.model,
      mlActive: mlUsed,
    },
  };
}

/**
 * Generate a full itinerary from prefs + optional destination IDs.
 */
export async function generate(prefs = {}, options = {}) {
  const {
    destinationIds = [],
    startDate = null,
    budgetMode = null,
  } = options;

  const dayCount = Number(prefs.days) > 0 ? Number(prefs.days) : 0;
  const maxDests = Math.max(1, Math.min(3, dayCount || 3));

  let destinations;
  if (destinationIds.length) {
    const found = await Destination.find({
      _id: { $in: destinationIds },
    }).lean();
    const byId = new Map(found.map((dest) => [String(dest._id), dest]));
    destinations = destinationIds
      .map((id) => byId.get(String(id)))
      .filter(Boolean);
  } else {
    const { recommendations } = await recommend(prefs, { ai: false });
    const ids = recommendations.slice(0, maxDests).map((r) => r.destination);
    const found = await Destination.find({ _id: { $in: ids } }).lean();
    const byId = new Map(found.map((dest) => [String(dest._id), dest]));
    destinations = ids.map((id) => byId.get(String(id))).filter(Boolean);
  }

  if (destinations.length > maxDests) {
    destinations = destinations.slice(0, maxDests);
  }

  // Budget mode: prefer cheaper destinations
  if (budgetMode === 'lower' && destinations.length > 1) {
    destinations = [...destinations].sort(
      (a, b) =>
        (Number(a.estimatedDailyBudget) || Number.POSITIVE_INFINITY) -
        (Number(b.estimatedDailyBudget) || Number.POSITIVE_INFINITY)
    );
  }

  // Interest regeneration: re-score and pick top matches
  if (budgetMode === 'interests' || options.regenerateByInterest) {
    const scored = await scoreDestinations(
      await Destination.find({}).lean(),
      prefs
    );
    destinations = scored
      .slice(0, Math.min(maxDests, scored.length))
      .map((s) => s.destinationDoc);
  }

  if (destinations.length > maxDests) {
    destinations = destinations.slice(0, maxDests);
  }

  const ordered = optimizeRoute(destinations);
  const feasibility = checkFeasibility({
    destinations: ordered,
    days: prefs.days,
    budget: prefs.budget,
  });

  const destNames = ordered.map((d) => d.name);
  const [hotels, activities, festivals] = await Promise.all([
    Hotel.find(
      await publicHotelFilter({ destination: { $in: destNames } })
    )
      .sort({ rating: -1 })
      .limit(20)
      .lean(),
    Activity.find(
      publicListingFilter({ destination: { $in: destNames } })
    )
      .sort({ rating: -1 })
      .limit(30)
      .lean(),
    Festival.find({
      destination: { $in: ordered.map((d) => d._id) },
    }).lean(),
  ]);

  const startName = String(prefs.startingLocation || '').trim();
  const startPin = startName ? await geocodePlace(startName) : null;

  const itinerary = generateItinerary({
    destinations: ordered,
    days: prefs.days,
    travellers: prefs.travellers || 1,
    interests: prefs.interests || [],
    budget: prefs.budget || 0,
    hotels,
    activities,
    startDate,
    startingLocation: startName,
    startLat: startPin?.latitude ?? null,
    startLng: startPin?.longitude ?? null,
  });
  const enrichedItinerary = await enrichItineraryDays(itinerary.days, prefs);
  const recommended = await scoreDestinations(ordered, prefs);

  return {
    destinations: ordered.map((d) => d._id),
    routeOrder: ordered.map((d) => d._id),
    recommendedDestinations: recommended.map(
      ({ destination, score, explanation }) => ({
        destination,
        score,
        explanation,
      })
    ),
    feasibility,
    festivals: festivals.map((f) => f._id),
    ...itinerary,
    days: enrichedItinerary.days,
    aiMeta: {
      itineraryProvider: enrichedItinerary.provider,
      model: enrichedItinerary.model,
    },
  };
}

/**
 * Regenerate itinerary for an existing trip shape.
 */
export async function regenerate(prefs = {}, options = {}) {
  return generate(prefs, {
    ...options,
    regenerateByInterest: options.mode === 'interests',
    budgetMode: options.mode === 'budget' ? 'lower' : options.budgetMode,
  });
}

export {
  scoreDestinations,
  checkFeasibility,
  optimizeRoute,
  generateItinerary,
  withDayOneStartingLocation,
};
