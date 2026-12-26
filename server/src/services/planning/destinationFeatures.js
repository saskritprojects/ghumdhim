const INTEREST_CATEGORY_MAP = {
  trekking: ['trekking', 'adventure', 'nature'],
  hiking: ['trekking', 'nature', 'adventure'],
  adventure: ['adventure', 'trekking', 'nature'],
  nature: ['nature', 'wildlife', 'trekking'],
  culture: ['cultural', 'popular'],
  food: ['cultural', 'popular'],
  wildlife: ['wildlife', 'nature'],
  photography: ['nature', 'cultural', 'popular'],
  historical: ['cultural', 'popular'],
  mountains: ['trekking', 'adventure', 'nature'],
  lakes: ['nature', 'popular'],
  waterfalls: ['nature', 'adventure'],
  festivals: ['cultural', 'popular'],
};

const STYLE_BUDGET_FACTOR = {
  budget: 0.7,
  backpacker: 0.65,
  balanced: 1,
  comfort: 1.3,
  luxury: 1.8,
  adventure: 1,
  nature: 1,
  cultural: 1,
  religious: 0.9,
  relaxation: 1.1,
  romantic: 1.2,
  family: 1.05,
  solo: 0.95,
};

const MONTH_MAP = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .trim();
}

function parseMonthToInt(month) {
  if (!month) return null;
  const key = normalize(month);
  return MONTH_MAP[key] ?? (Number.isFinite(Number(month)) ? Number(month) : null);
}

function destText(dest) {
  return [
    dest.name,
    dest.tagline,
    dest.description,
    dest.about,
    dest.category,
    ...(dest.tags || []),
    ...(dest.popularFor || []),
  ]
    .filter(Boolean)
    .join(' ');
}

function interestFit(interests, dest) {
  const normalized = interests.map(normalize).filter(Boolean);
  if (!normalized.length) return 0.45;

  const category = normalize(dest.category);
  const tags = (dest.tags || []).map(normalize);
  const popularFor = (dest.popularFor || []).map(normalize);

  let hits = 0;
  for (const interest of normalized) {
    const mapped = INTEREST_CATEGORY_MAP[interest] || [interest];
    if (
      mapped.includes(category) ||
      tags.some((t) => t.includes(interest) || interest.includes(t)) ||
      popularFor.some((t) => t.includes(interest) || interest.includes(t))
    ) {
      hits += 1;
    }
  }
  return hits / normalized.length;
}

function tfidfSimProxy(interests, dest) {
  const userText = interests.map(normalize).filter(Boolean).join(' ');
  const corpus = destText(dest);
  if (!userText || !corpus) return 0;

  const userTokens = new Set(userText.split(/\s+/).filter(Boolean));
  const destTokens = corpus.toLowerCase().split(/\s+/).filter(Boolean);
  if (!destTokens.length) return 0;

  let overlap = 0;
  for (const token of destTokens) {
    if (userTokens.has(token)) overlap += 1;
  }
  return overlap / destTokens.length;
}

function budgetFit(dest, prefs) {
  const days = Number(prefs.days) > 0 ? Number(prefs.days) : 0;
  const budget = Number(prefs.budget) || 0;
  const style = normalize(prefs.travelStyle) || 'balanced';
  const styleFactor = STYLE_BUDGET_FACTOR[style] || 1;
  const estDaily = Number(dest.estimatedDailyBudget) || 0;
  const tripCostEst = estDaily * days * styleFactor;

  if (budget > 0 && tripCostEst > 0) {
    const budgetRatio = budget / tripCostEst;
    return Math.max(0, Math.min(1, (budgetRatio - 0.6) / (1.6 - 0.6)));
  }
  return 0.55;
}

function seasonFit(dest, prefs) {
  const monthInt = parseMonthToInt(prefs.month);
  const bestMonths = dest.bestMonths || [];
  if (monthInt && bestMonths.length) {
    return bestMonths.includes(monthInt) ? 1 : 0;
  }
  return 0.5;
}

function qualityComp(dest) {
  const quality = Number(dest.rating) || 0;
  const reviewCount = Number(dest.reviewCount) || 0;
  return (
    0.7 * (quality / 5) +
    0.3 * (Math.log1p(reviewCount) / Math.log1p(5000))
  );
}

/**
 * Engineered features aligned with ml/scripts/build_destination_dataset.py
 */
export function computeDestinationFeatures(dest, prefs = {}) {
  const interests = prefs.interests || [];
  return {
    interest_fit: interestFit(interests, dest),
    tfidf_sim: tfidfSimProxy(interests, dest),
    budget_fit: budgetFit(dest, prefs),
    season_fit: seasonFit(dest, prefs),
    quality_comp: qualityComp(dest),
    popularity: dest.isPopular ? 1 : 0,
    external_quality: null,
    nasa_temp: null,
    nasa_precip: null,
  };
}

export { normalize, INTEREST_CATEGORY_MAP, STYLE_BUDGET_FACTOR };
