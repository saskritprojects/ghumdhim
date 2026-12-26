import {
  generateGeminiJson,
  getGeminiConfig,
  isGeminiConfigured,
} from './geminiClient.js';
import {
  ACTIVITY_CATEGORIES,
  inferActivityCategory,
} from '../../utils/activityCategory.js';

const ENTITY_CONFIG = {
  hotel: {
    roles: ['hotel', 'admin'],
    fields: ['description', 'about', 'highlights'],
  },
  guide: {
    roles: ['guide', 'admin'],
    fields: ['title', 'bio'],
  },
  activity: {
    roles: ['activity', 'admin'],
    fields: [
      'price',
      'duration',
      'location',
      'destination',
      'category',
      'description',
      'highlights',
      'includes',
      'excludes',
    ],
  },
  package: {
    roles: ['activity', 'admin'],
    fields: [
      'price',
      'durationDays',
      'durationLabel',
      'destination',
      'description',
      'inclusions',
      'exclusions',
      'includedAccommodation',
      'includedGuide',
      'itinerary',
    ],
  },
  destination: {
    roles: ['admin'],
    fields: ['description', 'tagline'],
  },
  attraction: {
    roles: ['admin'],
    fields: ['description'],
  },
  announcement: {
    roles: ['admin'],
    fields: ['message'],
  },
};

function cleanText(value, max = 1200) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .replace(/[*_`#]+/g, '')
    .trim()
    .slice(0, max);
}

function cleanPrice(value) {
  const n = Number(String(value ?? '').replace(/[^\d.]/g, ''));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

function inferActivityPlace(draft = {}) {
  const named = cleanText(draft.location || draft.destination, 80);
  if (named) return named;
  const hay = `${draft.name || ''} ${draft.title || ''}`.toLowerCase();
  if (/para|pokhara|sarangkot|phewa|begnas/.test(hay)) return 'Pokhara';
  if (/everest|lukla|namche|khumbu/.test(hay)) return 'Everest Region';
  if (/chitwan|safari|jungle|tharu/.test(hay)) return 'Chitwan';
  if (/lumbini|birthplace/.test(hay)) return 'Lumbini';
  if (/raft|trisuli|bhote koshi/.test(hay)) return 'Trishuli';
  if (/bandipur/.test(hay)) return 'Bandipur';
  return 'Kathmandu';
}

function inferActivityDuration(draft = {}) {
  const existing = cleanText(draft.duration, 40);
  if (existing) return existing;
  const hay = String(draft.name || '').toLowerCase();
  if (/multi[- ]?day|trek|expedition/.test(hay)) return '2 days';
  if (/sunrise|sunset|walk|tour/.test(hay)) return '3 hours';
  if (/para|bungee|zipline|raft/.test(hay)) return '4 hours';
  return 'Half day';
}

function inferActivityPrice(draft = {}) {
  const existing = cleanPrice(draft.price);
  if (existing != null && existing > 0) return existing;
  const hay = String(draft.name || '').toLowerCase();
  if (/everest|heli/.test(hay)) return 18000;
  if (/bungee/.test(hay)) return 8500;
  if (/para/.test(hay)) return 9500;
  if (/raft/.test(hay)) return 4500;
  if (/safari|jungle/.test(hay)) return 6500;
  if (/trek/.test(hay)) return 7500;
  return 3500;
}

function cleanDays(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.min(30, n);
}

function inferPackagePlace(draft = {}) {
  const named = cleanText(draft.destination || draft.location, 80);
  if (named) return named;
  const hay = `${draft.name || ''} ${draft.title || ''}`.toLowerCase();
  if (/annapurna|poon hill|\babc\b|mardi/.test(hay)) return 'Annapurna';
  if (/everest|lukla|namche|ebc/.test(hay)) return 'Everest Region';
  if (/langtang|gosaikunda/.test(hay)) return 'Langtang';
  if (/chitwan|safari/.test(hay)) return 'Chitwan';
  if (/pokhara/.test(hay)) return 'Pokhara';
  if (/lumbini/.test(hay)) return 'Lumbini';
  if (/mustang/.test(hay)) return 'Mustang';
  return 'Kathmandu';
}

function inferPackageDays(draft = {}) {
  const existing = cleanDays(draft.durationDays);
  if (existing) return existing;
  const hay = String(draft.name || '').toLowerCase();
  const named = hay.match(/(\d+)\s*-?\s*day/);
  if (named) return cleanDays(named[1]) || 3;
  if (/everest base camp|ebc/.test(hay)) return 12;
  if (/annapurna circuit/.test(hay)) return 14;
  if (/annapurna base camp|abc/.test(hay)) return 7;
  if (/trek/.test(hay)) return 7;
  if (/tour|escape|getaway/.test(hay)) return 3;
  return 4;
}

function inferPackagePrice(draft = {}) {
  const existing = cleanPrice(draft.price);
  if (existing != null && existing > 0) return existing;
  const days = inferPackageDays(draft);
  const hay = String(draft.name || '').toLowerCase();
  if (/everest/.test(hay)) return 145000;
  if (/annapurna circuit/.test(hay)) return 98000;
  if (/trek/.test(hay)) return 12000 * Math.max(3, days);
  return 8500 * Math.max(2, days);
}

function cleanActivityCategory(value, name = '') {
  const text = cleanText(value, 40);
  if (ACTIVITY_CATEGORIES.includes(text)) return text;
  return inferActivityCategory(name, text);
}

function cleanList(value, maxItems = 12, maxLen = 120) {
  const source = Array.isArray(value)
    ? value
    : String(value || '')
        .split(/[\n,]/)
        .map((v) => v.trim());
  const seen = new Set();
  const out = [];
  for (const item of source) {
    const text = cleanText(item, maxLen);
    const key = text.toLowerCase();
    if (!text || seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= maxItems) break;
  }
  return out;
}

function cleanItinerary(value, daysHint = 3) {
  const days = Math.min(14, Math.max(1, Number(daysHint) || 3));
  const source = Array.isArray(value) ? value : [];
  const out = [];
  for (let i = 0; i < Math.min(days, source.length || days); i += 1) {
    const row = source[i] || {};
    out.push({
      day: Number(row.day) || i + 1,
      title: cleanText(row.title || `Day ${i + 1}`, 80) || `Day ${i + 1}`,
      summary:
        cleanText(row.summary || row.description || '', 280) ||
        'Local experiences and free time.',
    });
  }
  if (!out.length) {
    for (let i = 0; i < days; i += 1) {
      out.push({
        day: i + 1,
        title: `Day ${i + 1}`,
        summary: 'Local experiences and free time.',
      });
    }
  }
  return out;
}

function pickFields(requested, allowed) {
  if (!Array.isArray(requested) || !requested.length) return [...allowed];
  const set = new Set(allowed);
  return requested.map(String).filter((f) => set.has(f));
}

function fallbackCopy(entityType, draft = {}, fields) {
  const name = cleanText(draft.name || draft.title || 'Listing', 80);
  const inferredPlace =
    entityType === 'activity'
      ? inferActivityPlace(draft)
      : entityType === 'package'
        ? inferPackagePlace(draft)
        : '';
  const place = cleanText(
    draft.location || draft.destination || inferredPlace || 'Nepal',
    80
  );
  const destination = cleanText(draft.destination || place, 80);
  const propertyType = cleanText(draft.propertyType || 'hotel', 40).toLowerCase();
  const stars = Number(draft.stars);
  const starLabel =
    Number.isFinite(stars) && stars >= 1 && stars <= 5 ? `${stars}-star ` : '';
  const amenityBits = cleanList(draft.amenities, 4, 40);
  const copy = {};

  if (fields.includes('price')) {
    copy.price =
      entityType === 'package' ? inferPackagePrice(draft) : inferActivityPrice(draft);
  }
  if (fields.includes('duration')) {
    copy.duration = inferActivityDuration(draft);
  }
  if (fields.includes('durationDays')) {
    copy.durationDays = inferPackageDays(draft);
  }
  if (fields.includes('durationLabel')) {
    const days = copy.durationDays || inferPackageDays(draft);
    copy.durationLabel =
      cleanText(draft.durationLabel, 40) ||
      (days === 1 ? '1 Day' : `${days} Days`);
  }
  if (fields.includes('location')) {
    copy.location = place;
  }
  if (fields.includes('destination')) {
    copy.destination = destination;
  }
  if (fields.includes('category')) {
    copy.category = cleanActivityCategory(draft.category, name);
  }
  if (fields.includes('description')) {
    copy.description =
      entityType === 'hotel'
        ? `${name} is a ${starLabel}${propertyType} in ${place}, a comfortable base for travellers exploring ${destination}.`
        : entityType === 'activity'
          ? `${name} is a memorable experience in ${place}, suitable for travellers seeking local adventure.`
          : entityType === 'destination'
            ? `${name} is a ${cleanText(draft.category, 40) || 'travel'} destination in ${place}, offering memorable scenery and local culture for visitors.`
            : entityType === 'attraction'
              ? `${name} is a notable highlight in ${place}, popular with travellers exploring the area.`
              : `${name} is a curated trip through ${place}, blending scenic travel with local culture.`;
  }
  if (fields.includes('tagline')) {
    copy.tagline =
      cleanText(draft.tagline, 120) ||
      `Discover ${name} in ${place}`;
  }
  if (fields.includes('message')) {
    const title = cleanText(draft.title, 80) || 'GhumDhim';
    copy.message = `We have an update about ${title}. Please review the details in your GhumDhim dashboard when you have a moment.`;
  }
  if (fields.includes('about')) {
    const amenityLine = amenityBits.length
      ? ` Guests can use ${amenityBits.join(', ')}.`
      : '';
    copy.about = `${name} is a ${starLabel}${propertyType} in ${place}. Travellers can use it as a comfortable base while exploring ${destination} and nearby Nepal routes.${amenityLine}`;
  }
  if (fields.includes('highlights')) {
    copy.highlights =
      entityType === 'activity'
        ? [
            `Guided experience in ${place}`,
            'Scenic stops along the route',
            'Local stories and photo time',
          ]
        : [
            `Prime location in ${place}`,
            'Warm hospitality',
            'Comfortable rooms',
            'Helpful local tips',
          ];
  }
  if (fields.includes('title')) {
    copy.title =
      cleanText(draft.specialization, 40)
        ? `Licensed ${draft.specialization} guide`
        : 'Licensed Nepal travel guide';
  }
  if (fields.includes('bio')) {
    const years = Number(draft.experienceYears) || 0;
    copy.bio = `I am a professional guide based in ${place}${
      years ? ` with ${years}+ years of experience` : ''
    }. I help travellers explore safely while discovering authentic local culture.`;
  }
  if (fields.includes('includes')) {
    copy.includes = [
      'Licensed local guide',
      'Safety briefing and equipment',
      'Hotel or meeting-point pickup',
    ];
  }
  if (fields.includes('excludes')) {
    copy.excludes = [
      'Personal expenses',
      'Travel insurance',
      'Tips',
    ];
  }
  if (fields.includes('inclusions')) {
    copy.inclusions = [
      'Accommodation as listed',
      'Selected guided activities',
      'Local transfers where applicable',
      'Trip coordination support',
    ];
  }
  if (fields.includes('exclusions')) {
    copy.exclusions = [
      'International flights',
      'Travel insurance',
      'Personal expenses and tips',
      'Meals not listed',
    ];
  }
  if (fields.includes('includedAccommodation')) {
    copy.includedAccommodation = `Comfortable lodging in ${place} for the trip duration.`;
  }
  if (fields.includes('includedGuide')) {
    copy.includedGuide = 'Experienced local guide support throughout the itinerary.';
  }
  if (fields.includes('itinerary')) {
    copy.itinerary = cleanItinerary(
      [],
      copy.durationDays || draft.durationDays || inferPackageDays(draft)
    );
    if (copy.itinerary[0]) {
      copy.itinerary[0].title = `Arrival in ${place}`;
      copy.itinerary[0].summary =
        'Welcome briefing, settle in, and a light orientation around the area.';
    }
  }
  if (entityType === 'hotel' && (copy.about || copy.description)) {
    const hotelText = copy.about || copy.description;
    if (fields.includes('about')) copy.about = hotelText;
    if (fields.includes('description')) copy.description = hotelText;
  }
  return copy;
}

function sanitizeCopy(entityType, raw = {}, fields, draft = {}) {
  const copy = {};
  if (fields.includes('price') && raw.price != null) {
    const price = cleanPrice(raw.price);
    if (price != null) copy.price = price;
  }
  if (fields.includes('duration') && raw.duration != null) {
    copy.duration = cleanText(raw.duration, 40);
  }
  if (fields.includes('location') && raw.location != null) {
    copy.location = cleanText(raw.location, 80);
  }
  if (fields.includes('destination') && raw.destination != null) {
    copy.destination = cleanText(raw.destination, 80);
  }
  if (fields.includes('category') && raw.category != null) {
    copy.category = cleanActivityCategory(raw.category, draft.name);
  }
  if (fields.includes('durationDays') && raw.durationDays != null) {
    const days = cleanDays(raw.durationDays);
    if (days) copy.durationDays = days;
  }
  if (fields.includes('durationLabel') && raw.durationLabel != null) {
    copy.durationLabel = cleanText(raw.durationLabel, 40);
  }
  if (fields.includes('description') && raw.description != null) {
    copy.description = cleanText(raw.description, 900);
  }
  if (fields.includes('tagline') && raw.tagline != null) {
    copy.tagline = cleanText(raw.tagline, 160);
  }
  if (fields.includes('message') && raw.message != null) {
    copy.message = cleanText(raw.message, 1200);
  }
  if (fields.includes('about') && raw.about != null) {
    copy.about = cleanText(raw.about, 1400);
  }
  if (fields.includes('highlights') && raw.highlights != null) {
    copy.highlights = cleanList(
      raw.highlights,
      entityType === 'activity' ? 3 : 8,
      80
    );
  }
  if (fields.includes('title') && raw.title != null) {
    copy.title = cleanText(raw.title, 90);
  }
  if (fields.includes('bio') && raw.bio != null) {
    copy.bio = cleanText(raw.bio, 1200);
  }
  if (fields.includes('inclusions') && raw.inclusions != null) {
    copy.inclusions = cleanList(raw.inclusions, 14, 100);
  }
  if (fields.includes('exclusions') && raw.exclusions != null) {
    copy.exclusions = cleanList(raw.exclusions, 14, 100);
  }
  if (fields.includes('includes') && raw.includes != null) {
    copy.includes = cleanList(raw.includes, 3, 120);
  }
  if (fields.includes('excludes') && raw.excludes != null) {
    copy.excludes = cleanList(raw.excludes, 3, 120);
  }
  if (
    fields.includes('includedAccommodation') &&
    raw.includedAccommodation != null
  ) {
    copy.includedAccommodation = cleanText(raw.includedAccommodation, 240);
  }
  if (fields.includes('includedGuide') && raw.includedGuide != null) {
    copy.includedGuide = cleanText(raw.includedGuide, 240);
  }
  if (fields.includes('itinerary') && raw.itinerary != null) {
    copy.itinerary = cleanItinerary(
      raw.itinerary,
      copy.durationDays || draft.durationDays || 3
    );
  }

  const fallback = fallbackCopy(entityType, draft, fields);
  for (const field of fields) {
    if (
      copy[field] == null ||
      copy[field] === '' ||
      (Array.isArray(copy[field]) && !copy[field].length)
    ) {
      copy[field] = fallback[field];
    }
  }
  if (entityType === 'hotel') {
    const hotelText = copy.about || copy.description || fallback.about || fallback.description;
    if (fields.includes('about')) copy.about = hotelText;
    if (fields.includes('description')) copy.description = hotelText;
  }
  if (entityType === 'activity') {
    for (const key of ['highlights', 'includes', 'excludes']) {
      if (!fields.includes(key)) continue;
      const current = Array.isArray(copy[key]) ? copy[key].slice(0, 3) : [];
      for (const item of fallback[key] || []) {
        if (current.length >= 3) break;
        if (!current.includes(item)) current.push(item);
      }
      copy[key] = current.slice(0, 3);
    }
  }
  return copy;
}

export function getListingCopyEntityConfig(entityType) {
  return ENTITY_CONFIG[entityType] || null;
}

export function canGenerateListingCopy(userRole, entityType) {
  const config = ENTITY_CONFIG[entityType];
  if (!config) return false;
  return config.roles.includes(userRole);
}

/**
 * Generate draft listing copy. Never auto-saves — caller applies to form fields.
 */
export async function generateListingCopy({
  entityType,
  fields: requestedFields,
  draft = {},
  userRole,
}) {
  const config = ENTITY_CONFIG[entityType];
  if (!config) {
    const error = new Error('Unsupported listing type');
    error.status = 400;
    throw error;
  }
  if (!config.roles.includes(userRole)) {
    const error = new Error('Not allowed to generate copy for this listing type');
    error.status = 403;
    throw error;
  }

  const fields = pickFields(requestedFields, config.fields);
  if (!fields.length) {
    const error = new Error('No valid fields requested');
    error.status = 400;
    throw error;
  }

  if (!isGeminiConfigured()) {
    return {
      provider: 'rules',
      model: null,
      copy: fallbackCopy(entityType, draft, fields),
    };
  }

  const modelDraft = { ...draft };
  if (entityType === 'guide') {
    delete modelDraft.title;
    delete modelDraft.bio;
  }
  if (entityType === 'activity') {
    delete modelDraft.price;
    delete modelDraft.duration;
    delete modelDraft.category;
    delete modelDraft.description;
    delete modelDraft.highlights;
    delete modelDraft.includes;
    delete modelDraft.excludes;
  }
  if (entityType === 'package') {
    delete modelDraft.price;
    delete modelDraft.durationDays;
    delete modelDraft.durationLabel;
    delete modelDraft.description;
    delete modelDraft.inclusions;
    delete modelDraft.exclusions;
    delete modelDraft.includedAccommodation;
    delete modelDraft.includedGuide;
    delete modelDraft.itinerary;
  }

  const requestCopy = () =>
    generateGeminiJson({
      system:
        entityType === 'activity' || entityType === 'package'
          ? 'You write marketplace listing drafts for GhumDhim, a Nepal travel platform. Return strict JSON only. Use the listing name as the main clue. Suggest editable draft values the provider can review. Keep tone warm, clear, and trustworthy. No Markdown.'
          : 'You write marketplace listing copy for GhumDhim, a Nepal travel platform. Return strict JSON only. Use factual details from the draft. Do not invent prices, ratings, licenses, or unverifiable claims. Keep tone warm, clear, and trustworthy. No Markdown.',
      user: JSON.stringify({
        task:
          entityType === 'hotel'
            ? 'Write inviting hotel listing copy for guests. description and about must mean the same thing: a warm, specific introduction to this property. Use the hotel name, property type, destination, location, stars, and listed amenities only. Do not invent facilities, prices, ratings, awards, or nearby distances. 80 to 140 words. No Markdown.'
            : entityType === 'guide'
              ? 'Write a fresh public headline and first-person About bio for this Nepal tour guide. Use only the guide name, specialization, base location, languages, and years of experience from the draft. Ignore any previous headline or bio. Do not invent ratings, prices, permits, or awards. Headline at most 12 words. Bio 60 to 110 words. No Markdown.'
            : entityType === 'activity'
              ? 'From the activity name, draft a complete provider listing. Suggest a realistic NPR price per person, a short duration label, a Nepal location, a destination, a category, a description, what travellers will do, inclusions, and exclusions. Category must be one of: Adventure, Outdoor, Culture, Wellness, Water Activities, Wildlife, Food & Drink, Photography, Family Friendly. Keep any location or destination already in the draft unless the name clearly points somewhere else. These are editable suggestions, not live ratings or awards. Description 50 to 90 words. Exactly 3 lines for what travellers will do, 3 inclusions, and 3 exclusions. No Markdown.'
            : entityType === 'package'
              ? 'From the package name, draft a complete trip package. Suggest a realistic NPR price per person, duration in days, a duration label, a Nepal destination, a description, inclusions, exclusions, included accommodation, included guide, and a day-by-day itinerary matching the duration. These are editable suggestions, not live ratings or awards. Description 60 to 110 words. No Markdown.'
            : entityType === 'destination' || entityType === 'attraction'
              ? 'Generate destination catalog copy for an admin form.'
              : entityType === 'announcement'
                ? 'Generate announcement message copy for an admin broadcast form.'
                : 'Generate listing copy fields for a provider form.',
        entityType,
        fields,
        draft: modelDraft,
        outputSchema:
          entityType === 'package'
            ? {
                price: 0,
                durationDays: 1,
                durationLabel: 'string',
                destination: 'string',
                description: 'string',
                inclusions: ['string'],
                exclusions: ['string'],
                includedAccommodation: 'string',
                includedGuide: 'string',
                itinerary: [{ day: 1, title: 'string', summary: 'string' }],
              }
            : entityType === 'hotel'
              ? {
                  description:
                    '2-3 sentence hotel introduction for listing cards',
                  about:
                    'Same hotel introduction guests read on the public page, 80-140 words',
                }
              : entityType === 'guide'
                ? { title: 'string', bio: 'string' }
                : entityType === 'destination'
                  ? { description: 'string', tagline: 'string' }
                  : entityType === 'attraction'
                    ? { description: 'string' }
                    : entityType === 'announcement'
                      ? { message: 'string' }
                      : {
                          price: 0,
                          duration: 'string',
                          location: 'string',
                          destination: 'string',
                          category: 'Culture',
                          description: 'string',
                          highlights: ['string', 'string', 'string'],
                          includes: ['string', 'string', 'string'],
                          excludes: ['string', 'string', 'string'],
                        },
      }),
      temperature: 0.55,
      maxOutputTokens: 1800,
    });

  try {
    let result;
    try {
      result = await requestCopy();
    } catch (error) {
      if (!/high demand|try again|429|503|unavailable/i.test(error.message || '')) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 1600));
      result = await requestCopy();
    }
    return {
      provider: 'gemini',
      model: result.model,
      copy: sanitizeCopy(entityType, result.data || {}, fields, draft),
    };
  } catch (error) {
    console.warn('Gemini listing-copy fallback:', error.message);
    return {
      provider: 'rules',
      model: null,
      copy: fallbackCopy(entityType, draft, fields),
      warning: error.message || 'AI unavailable; used template copy',
    };
  }
}

export function listingCopyStatus() {
  const { model } = getGeminiConfig();
  return {
    geminiConfigured: isGeminiConfigured(),
    model: isGeminiConfigured() ? model : null,
    entities: Object.keys(ENTITY_CONFIG),
  };
}
