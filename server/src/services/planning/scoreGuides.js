import { predictProbability, isModelLoaded, blendMlScore } from './mlModel.js';
import { rankWithMlService } from './mlServiceClient.js';

const INTEREST_TO_SPECIALIZATION = {
  trekking: 'trekking',
  adventure: 'adventure',
  nature: 'adventure',
  wildlife: 'wildlife',
  culture: 'cultural',
  food: 'cultural',
  photography: 'photography',
};

function norm(v) {
  return String(v || '').toLowerCase().trim();
}

function qualityComp(rating, reviewCount) {
  const r = Number(rating) || 0;
  const c = Number(reviewCount) || 0;
  return 0.7 * (r / 5) + 0.3 * (Math.log1p(c) / Math.log1p(5000));
}

export function guideFeatures(guide, prefs = {}) {
  const interests = (prefs.interests || []).map(norm).filter(Boolean);
  const spec = norm(guide.specialization);
  let interest_fit = 0.45;
  if (interests.length) {
    let hits = 0;
    for (const i of interests) {
      const mapped = INTEREST_TO_SPECIALIZATION[i] || i;
      if (spec.includes(mapped) || mapped.includes(spec)) hits += 1;
    }
    interest_fit = hits / interests.length;
  }

  const budget = Number(prefs.budget) || 0;
  const days = Number(prefs.days) > 0 ? Number(prefs.days) : 0;
  const rate = Number(guide.dailyRate) || 0;
  let budget_fit = 0.55;
  if (budget > 0 && rate > 0 && days > 0) {
    const ratio = budget / days / rate;
    budget_fit = Math.max(0, Math.min(1, (ratio - 0.6) / (1.6 - 0.6)));
  }

  const years = Number(guide.experienceYears) || 0;
  return {
    interest_fit,
    budget_fit,
    quality_comp: qualityComp(guide.rating, guide.reviewCount),
    experience_norm: Math.min(1, years / 15),
    top_rated: guide.isTopRated ? 1 : 0,
    verified: guide.verified ? 1 : 0,
  };
}

export function scoreGuide(guide, prefs = {}, options = {}) {
  const f = guideFeatures(guide, prefs);
  const available = options.available === true;
  const ruleScore = Math.round(
    f.interest_fit * 35 +
      f.quality_comp * 25 +
      f.budget_fit * 15 +
      f.experience_norm * 10 +
      (available ? 15 : 0) +
      f.top_rated * 5
  );
  const mlProb = predictProbability('guide_classifier', f);
  const score = blendMlScore(ruleScore, mlProb);
  const parts = [
    guide.specialization || 'Guide',
    available ? 'Available for selected dates' : 'May be unavailable',
    Number(guide.dailyRate) > 0
      ? `NPR ${Number(guide.dailyRate).toLocaleString()}/day`
      : 'Rate not listed',
  ];
  if (isModelLoaded('guide_classifier')) {
    parts.push('Ranked by trained ML preference model');
  }
  return {
    score,
    mlProbability: mlProb != null ? Number(mlProb.toFixed(4)) : null,
    mlActive: isModelLoaded('guide_classifier'),
    explanation: parts.join(' · '),
  };
}

export async function scoreGuides(guides, prefs = {}, availabilityById = {}) {
  const list = Array.isArray(guides) ? guides : [];
  const remote = await rankWithMlService(
    'guide',
    list.map((g) => ({
      id: String(g._id),
      specialization: g.specialization,
      dailyRate: g.dailyRate,
      rating: g.rating,
      reviewCount: g.reviewCount,
      experienceYears: g.experienceYears,
      isTopRated: g.isTopRated,
      verified: g.verified,
      available: Boolean(availabilityById[String(g._id)]),
    })),
    prefs
  );
  if (!remote?.results?.length) {
    return list.map((g) => ({
      guide: g,
      ...scoreGuide(g, prefs, {
        available: Boolean(availabilityById[String(g._id)]),
      }),
      provider: 'local',
    }));
  }
  const byId = new Map(remote.results.map((r) => [String(r.id), r]));
  return list
    .map((g) => {
      const hit = byId.get(String(g._id));
      const local = scoreGuide(g, prefs, {
        available: Boolean(availabilityById[String(g._id)]),
      });
      return {
        guide: g,
        score: hit?.score ?? local.score,
        mlProbability: hit?.mlProbability ?? local.mlProbability,
        mlActive: Boolean(hit?.mlActive ?? local.mlActive),
        explanation: hit?.explanation || local.explanation,
        provider: 'python-ml',
      };
    })
    .sort((a, b) => b.score - a.score);
}
