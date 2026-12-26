/**
 * Score activities against tourist preferences.
 * Uses trained ML classifier when ml/models/activity_classifier.json exists.
 */

import { predictProbability, isModelLoaded, blendMlScore } from './mlModel.js';
import { rankWithMlService } from './mlServiceClient.js';

const INTEREST_TO_ACTIVITY_CATEGORIES = {
  trekking: ['Adventure', 'Outdoor'],
  adventure: ['Adventure', 'Outdoor'],
  nature: ['Outdoor', 'Wildlife'],
  culture: ['Culture', 'Food & Drink'],
  food: ['Culture', 'Food & Drink'],
  wildlife: ['Wildlife', 'Outdoor'],
  photography: ['Photography'],
};

function normStr(v) {
  return String(v || '').toLowerCase().trim();
}

function normalize0to1(x, minX, maxX) {
  if (maxX <= minX) return 0;
  const t = (x - minX) / (maxX - minX);
  return Math.max(0, Math.min(1, t));
}

function interestFitScore(userInterests, activityCategory) {
  const interests = (userInterests || []).map(normStr).filter(Boolean);
  if (!interests.length) return 0.45;
  const cat = normStr(activityCategory);

  let hits = 0;
  for (const i of interests) {
    const mapped = INTEREST_TO_ACTIVITY_CATEGORIES[i] || [i];
    const mappedNorm = mapped.map(normStr);
    if (mappedNorm.includes(cat)) hits += 1;
  }
  return hits / interests.length;
}

function difficultyFitScore(activityDifficulty, preferredDifficulty) {
  if (!preferredDifficulty) return 0.5;
  return normStr(activityDifficulty) === normStr(preferredDifficulty) ? 1 : 0;
}

function priceFitScore({ price, budgetPerDay }) {
  const p = Number(price) || 0;
  if (!p || !budgetPerDay) return 0.55;
  const ratio = budgetPerDay / p;
  return Math.max(0, Math.min(1, (ratio - 0.6) / (1.6 - 0.6)));
}

function qualityScore({ rating, reviewCount }) {
  const r = Number(rating) || 0;
  const c = Number(reviewCount) || 0;
  const ratingNorm = normalize0to1(r, 0, 5);
  const logReviews = Math.log1p(c);
  const reviewNorm = normalize0to1(logReviews, 0, Math.log1p(5000));
  return 0.7 * ratingNorm + 0.3 * reviewNorm;
}

export function activityFeatures(activity, prefs = {}) {
  const interests = prefs.interests || [];
  const budget = Number(prefs.budget) || 0;
  const days = Number(prefs.days) > 0 ? Number(prefs.days) : 0;
  const budgetPerDay = budget > 0 && days > 0 ? budget / days : 0;
  const durationHours = Number(activity.durationHours) || 0;

  let duration_fit = 0.5;
  if (durationHours) {
    if (days <= 4) {
      duration_fit = durationHours <= 3 ? 1 : durationHours <= 6 ? 0.75 : 0.25;
    } else if (days <= 8) {
      duration_fit = durationHours <= 6 ? 0.9 : durationHours <= 12 ? 0.7 : 0.4;
    } else {
      duration_fit = 0.65;
    }
  }

  return {
    category_fit: interestFitScore(interests, activity.category || ''),
    difficulty_fit: difficultyFitScore(
      activity.difficulty,
      prefs.preferredDifficulty
    ),
    duration_fit,
    price_fit: priceFitScore({ price: activity.price || 0, budgetPerDay }),
    quality_comp: qualityScore({
      rating: activity.rating,
      reviewCount: activity.reviewCount,
    }),
    popularity: activity.isPopular ? 1 : 0,
  };
}

/**
 * @param {object} activity Activity lean doc
 * @param {object} prefs Tourist prefs
 * @returns {{score:number, explanation:string, mlProbability?:number|null, mlActive?:boolean}}
 */
export function scoreActivity(activity, prefs = {}) {
  const f = activityFeatures(activity, prefs);
  const weightedAvg =
    f.category_fit * 0.3 +
    f.difficulty_fit * 0.1 +
    f.duration_fit * 0.1 +
    f.price_fit * 0.2 +
    f.quality_comp * 0.2 +
    f.popularity * 0.1;
  const ruleScore = Math.max(0, Math.min(100, Math.round(weightedAvg * 100)));
  const mlProb = predictProbability('activity_classifier', f);
  const score = blendMlScore(ruleScore, mlProb);

  const explanationParts = [
    `Category fit: ${f.category_fit.toFixed(2)}`,
    `Price fit: ${f.price_fit.toFixed(2)}`,
    `Quality: ${f.quality_comp.toFixed(2)}`,
  ];
  if (Number(activity.durationHours)) {
    explanationParts.push(`Duration: ${activity.durationHours}h`);
  }
  if (f.popularity) explanationParts.push('Popular option');
  if (isModelLoaded('activity_classifier')) {
    explanationParts.push('Ranked by trained ML preference model');
  }

  return {
    score,
    mlProbability: mlProb != null ? Number(mlProb.toFixed(4)) : null,
    mlActive: isModelLoaded('activity_classifier'),
    explanation: explanationParts.join(' · '),
  };
}

export async function scoreActivities(activities, prefs = {}) {
  const list = Array.isArray(activities) ? activities : [];
  const remote = await rankWithMlService(
    'activity',
    list.map((a) => ({
      id: String(a._id),
      category: a.category,
      difficulty: a.difficulty,
      durationHours: a.durationHours,
      price: a.price,
      rating: a.rating,
      reviewCount: a.reviewCount,
      isPopular: a.isPopular,
    })),
    prefs
  );
  if (!remote?.results?.length) {
    return list.map((a) => ({
      activity: a,
      ...scoreActivity(a, prefs),
      provider: 'local',
    }));
  }
  const byId = new Map(remote.results.map((r) => [String(r.id), r]));
  return list
    .map((a) => {
      const hit = byId.get(String(a._id));
      const local = scoreActivity(a, prefs);
      return {
        activity: a,
        score: hit?.score ?? local.score,
        mlProbability: hit?.mlProbability ?? local.mlProbability,
        mlActive: Boolean(hit?.mlActive ?? local.mlActive),
        explanation: hit?.explanation || local.explanation,
        provider: 'python-ml',
      };
    })
    .sort((a, b) => b.score - a.score);
}
