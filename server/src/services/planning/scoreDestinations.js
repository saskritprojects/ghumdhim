import {
  normalize,
  INTEREST_CATEGORY_MAP,
  STYLE_BUDGET_FACTOR,
} from './destinationFeatures.js';
import { predictLikeProbability, isMlModelLoaded } from './mlDestinationModel.js';
import { rankWithMlService } from './mlServiceClient.js';

function buildReasons(dest, prefs, interests) {
  const reasons = [];
  const days = Number(prefs.days) > 0 ? Number(prefs.days) : 0;
  const budget = Number(prefs.budget) || 0;
  const month = prefs.month ? Number(prefs.month) : null;
  const style = normalize(prefs.travelStyle) || 'balanced';
  const styleFactor = STYLE_BUDGET_FACTOR[style] || 1;

  const category = normalize(dest.category);
  const tags = (dest.tags || []).map(normalize);
  const popularFor = (dest.popularFor || []).map(normalize);

  let interestHits = 0;
  for (const interest of interests) {
    const mapped = INTEREST_CATEGORY_MAP[interest] || [interest];
    if (
      mapped.includes(category) ||
      tags.some((t) => t.includes(interest) || interest.includes(t)) ||
      popularFor.some((t) => t.includes(interest) || interest.includes(t))
    ) {
      interestHits += 1;
    }
  }
  if (interests.length && interestHits) {
    reasons.push(
      `Matches ${interestHits} of your interests (${interests.join(', ')})`
    );
  }

  const daily = Number(dest.estimatedDailyBudget) || 0;
  const tripCost = daily * days * styleFactor;
  if (budget > 0 && daily > 0 && days > 0) {
    const ratio = tripCost / budget;
    if (ratio <= 0.85) {
      reasons.push('Fits comfortably within your budget');
    } else if (ratio <= 1.1) {
      reasons.push('Roughly matches your budget');
    } else if (ratio <= 1.4) {
      reasons.push('Slightly above budget — consider fewer days');
    } else {
      reasons.push('May exceed your stated budget');
    }
  }

  const bestMonths = dest.bestMonths || [];
  if (month && bestMonths.length) {
    if (bestMonths.includes(month)) {
      reasons.push(`Month ${month} is a good season here`);
    } else {
      reasons.push(`Month ${month} is outside peak season`);
    }
  }

  if (style === 'luxury' && dest.rating >= 4.7) {
    reasons.push('Highly rated destination for comfort travel');
  }

  if (isMlModelLoaded()) {
    reasons.push('Ranked by trained ML preference model');
  }

  return reasons;
}

function ruleBasedScore(dest, prefs, interests) {
  let score = 40;

  const category = normalize(dest.category);
  const tags = (dest.tags || []).map(normalize);
  const popularFor = (dest.popularFor || []).map(normalize);
  const days = Number(prefs.days) > 0 ? Number(prefs.days) : 0;
  const budget = Number(prefs.budget) || 0;
  const month = prefs.month ? Number(prefs.month) : null;
  const style = normalize(prefs.travelStyle) || 'balanced';
  const styleFactor = STYLE_BUDGET_FACTOR[style] || 1;

  let interestHits = 0;
  for (const interest of interests) {
    const mapped = INTEREST_CATEGORY_MAP[interest] || [interest];
    if (
      mapped.includes(category) ||
      tags.some((t) => t.includes(interest) || interest.includes(t)) ||
      popularFor.some((t) => t.includes(interest) || interest.includes(t))
    ) {
      interestHits += 1;
    }
  }
  if (interests.length) {
    score += (interestHits / interests.length) * 35;
  } else {
    score += 10;
  }

  const daily = Number(dest.estimatedDailyBudget) || 0;
  const tripCost = daily * days * styleFactor;
  if (budget > 0 && daily > 0 && days > 0) {
    const ratio = tripCost / budget;
    if (ratio <= 0.85) score += 20;
    else if (ratio <= 1.1) score += 12;
    else if (ratio <= 1.4) score += 4;
    else score -= 10;
  } else {
    score += 5;
  }

  const bestMonths = dest.bestMonths || [];
  if (month && bestMonths.length) {
    if (bestMonths.includes(month)) score += 15;
    else score -= 5;
  }

  if (style === 'adventure' || interests.includes('adventure')) {
    if (['adventure', 'trekking'].includes(category)) score += 5;
  }
  if (style === 'nature' && ['nature', 'wildlife'].includes(category)) score += 5;
  if (style === 'cultural' && category === 'cultural') score += 5;
  if (style === 'religious' && (category === 'cultural' || tags.includes('religious'))) {
    score += 5;
  }
  if (style === 'family' && (popularFor.includes('family') || tags.includes('family'))) {
    score += 4;
  }
  if (style === 'luxury' && dest.rating >= 4.7) score += 5;
  if (dest.isPopular) score += 5;
  const preferred = (prefs.destinationIds || []).map(String);
  if (preferred.includes(String(dest._id))) score += 12;

  return Math.max(0, Math.min(100, Math.round(score)));
}

function scoreDestinationsLocal(destinations, prefs = {}) {
  const interests = (prefs.interests || []).map(normalize);
  const mlActive = isMlModelLoaded();

  return destinations
    .map((dest) => {
      const reasons = buildReasons(dest, prefs, interests);
      const ruleScore = ruleBasedScore(dest, prefs, interests);
      const mlProb = predictLikeProbability(dest, prefs);

      let score = ruleScore;
      if (mlProb != null) {
        const mlScore = Math.round(mlProb * 100);
        score = Math.round(mlScore * 0.7 + ruleScore * 0.3);
      }

      return {
        destination: dest._id,
        destinationDoc: dest,
        score,
        mlProbability: mlProb != null ? Number(mlProb.toFixed(4)) : null,
        mlActive,
        provider: mlActive ? 'node-ml' : 'rules',
        explanation:
          reasons.join('. ') ||
          `${dest.name} is a solid Nepal travel option for your trip.`,
      };
    })
    .sort((a, b) => b.score - a.score);
}

/**
 * Score destinations against tourist preferences.
 * Prefers the Python recommendation service when ML_SERVICE_URL is set.
 * @param {object[]} destinations - lean Destination docs
 * @param {object} prefs - { interests[], budget, days, month, travelStyle }
 */
export async function scoreDestinations(destinations, prefs = {}) {
  const list = Array.isArray(destinations) ? destinations : [];
  if (!list.length) return [];

  const remote = await rankWithMlService(
    'destination',
    list.map((dest) => ({
      id: String(dest._id),
      name: dest.name,
      tagline: dest.tagline,
      description: dest.description,
      about: dest.about,
      category: dest.category,
      tags: dest.tags,
      popularFor: dest.popularFor,
      bestMonths: dest.bestMonths,
      estimatedDailyBudget: dest.estimatedDailyBudget,
      rating: dest.rating,
      reviewCount: dest.reviewCount,
      isPopular: dest.isPopular,
    })),
    prefs
  );

  if (!remote?.results?.length) {
    return scoreDestinationsLocal(list, prefs);
  }

  const byId = new Map(remote.results.map((r) => [String(r.id), r]));
  const interests = (prefs.interests || []).map(normalize);

  return list
    .map((dest) => {
      const hit = byId.get(String(dest._id));
      const reasons = buildReasons(dest, prefs, interests);
      if (hit?.mlActive) reasons.push('Ranked by Python ML recommendation service');
      const preferred = (prefs.destinationIds || []).map(String);
      const baseScore = hit?.score ?? ruleBasedScore(dest, prefs, interests);
      const score = preferred.includes(String(dest._id))
        ? Math.min(100, Number(baseScore) + 12)
        : baseScore;
      return {
        destination: dest._id,
        destinationDoc: dest,
        score,
        mlProbability: hit?.mlProbability ?? null,
        mlActive: Boolean(hit?.mlActive),
        provider: 'python-ml',
        explanation:
          hit?.explanation ||
          reasons.join('. ') ||
          `${dest.name} is a solid Nepal travel option for your trip.`,
      };
    })
    .sort((a, b) => b.score - a.score);
}

/** Sync local fallback (used by unit tests / offline helpers). */
export { scoreDestinationsLocal };
