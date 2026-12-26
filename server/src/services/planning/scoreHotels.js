import { predictProbability, isModelLoaded, blendMlScore } from './mlModel.js';
import { rankWithMlService } from './mlServiceClient.js';

function norm(v) {
  return String(v || '').toLowerCase().trim();
}

function qualityComp(rating, reviewCount) {
  const r = Number(rating) || 0;
  const c = Number(reviewCount) || 0;
  return 0.7 * (r / 5) + 0.3 * (Math.log1p(c) / Math.log1p(5000));
}

export function hotelFeatures(hotel, prefs = {}) {
  const budget = Number(prefs.budget) || 0;
  const days = Number(prefs.days) > 0 ? Number(prefs.days) : 0;
  const price = Number(hotel.pricePerNight) || 0;
  const style = norm(prefs.travelStyle) || 'balanced';
  const styleFactor =
    { budget: 0.7, backpacker: 0.65, balanced: 1, comfort: 1.3, luxury: 1.8 }[
      style
    ] || 1;

  let price_fit = 0.55;
  if (budget > 0 && price > 0 && days > 0) {
    const hotelBudgetShare = (price * days * styleFactor) / budget;
    price_fit = Math.max(0, Math.min(1, 1.2 - hotelBudgetShare));
  }

  const stars = Number(hotel.stars) || 0;
  let style_fit = 0.5;
  if (!(stars > 0)) style_fit = 0.5;
  else if (style === 'luxury') style_fit = stars >= 4 ? 1 : 0.3;
  else if (style === 'budget' || style === 'backpacker')
    style_fit = stars <= 3 ? 1 : 0.4;
  else style_fit = stars >= 3 && stars <= 4 ? 0.9 : 0.6;

  return {
    price_fit,
    quality_comp: qualityComp(hotel.rating, hotel.reviewCount),
    stars_norm: stars / 5,
    style_fit,
    featured: hotel.isFeatured ? 1 : 0,
    verified: hotel.verified ? 1 : 0,
  };
}

export function scoreHotel(hotel, prefs = {}, options = {}) {
  const f = hotelFeatures(hotel, prefs);
  const available = options.available === true;
  const ruleScore = Math.round(
    f.quality_comp * 45 +
      f.price_fit * 25 +
      f.style_fit * 15 +
      f.stars_norm * 10 +
      (available ? 15 : 0) +
      f.featured * 5
  );
  const mlProb = predictProbability('hotel_classifier', f);
  const score = blendMlScore(ruleScore, mlProb);
  const parts = [
    `NPR ${Number(hotel.pricePerNight || 0).toLocaleString()}/night`,
    available ? 'Available for selected dates' : 'May be unavailable',
  ];
  if (isModelLoaded('hotel_classifier')) {
    parts.push('Ranked by trained ML preference model');
  }
  return {
    score,
    mlProbability: mlProb != null ? Number(mlProb.toFixed(4)) : null,
    mlActive: isModelLoaded('hotel_classifier'),
    explanation: parts.join(' · '),
  };
}

/** Batch score via Python service when available. */
export async function scoreHotels(hotels, prefs = {}, availabilityById = {}) {
  const list = Array.isArray(hotels) ? hotels : [];
  const remote = await rankWithMlService(
    'hotel',
    list.map((h) => ({
      id: String(h._id),
      pricePerNight: h.pricePerNight,
      rating: h.rating,
      reviewCount: h.reviewCount,
      stars: h.stars,
      isFeatured: h.isFeatured,
      verified: h.verified,
      available: Boolean(availabilityById[String(h._id)]),
    })),
    prefs
  );
  if (!remote?.results?.length) {
    return list.map((h) => ({
      hotel: h,
      ...scoreHotel(h, prefs, {
        available: Boolean(availabilityById[String(h._id)]),
      }),
      provider: 'local',
    }));
  }
  const byId = new Map(remote.results.map((r) => [String(r.id), r]));
  return list
    .map((h) => {
      const hit = byId.get(String(h._id));
      const local = scoreHotel(h, prefs, {
        available: Boolean(availabilityById[String(h._id)]),
      });
      return {
        hotel: h,
        score: hit?.score ?? local.score,
        mlProbability: hit?.mlProbability ?? local.mlProbability,
        mlActive: Boolean(hit?.mlActive ?? local.mlActive),
        explanation: hit?.explanation || local.explanation,
        provider: 'python-ml',
      };
    })
    .sort((a, b) => b.score - a.score);
}
