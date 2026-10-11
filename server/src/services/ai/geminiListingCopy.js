import {
  generateGeminiJson,
  getGeminiConfig,
  isGeminiConfigured,
} from './geminiClient.js';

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
    fields: ['description'],
  },
  package: {
    roles: ['activity', 'admin'],
    fields: [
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
  const place = cleanText(
    draft.destination || draft.location || 'Nepal',
    80
  );
  const copy = {};

  if (fields.includes('description')) {
    copy.description =
      entityType === 'hotel'
        ? `${name} offers a comfortable stay in ${place}, ideal for travellers exploring Nepal.`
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
    copy.about = `Welcome to ${name}. Guests enjoy thoughtful hospitality, helpful staff, and a convenient base for discovering ${place}.`;
  }
  if (fields.includes('highlights')) {
    copy.highlights = [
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
    copy.itinerary = cleanItinerary([], draft.durationDays || 3);
    if (copy.itinerary[0]) {
      copy.itinerary[0].title = `Arrival in ${place}`;
      copy.itinerary[0].summary =
        'Welcome briefing, settle in, and a light orientation around the area.';
    }
  }
  return copy;
}

function sanitizeCopy(entityType, raw = {}, fields, draft = {}) {
  const copy = {};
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
    copy.highlights = cleanList(raw.highlights, 8, 80);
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
    copy.itinerary = cleanItinerary(raw.itinerary, draft.durationDays || 3);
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

  try {
    const { data, model } = await generateGeminiJson({
      system:
        'You write marketplace listing copy for GhumDhim, a Nepal travel platform. Return strict JSON only. Use factual details from the draft. Do not invent prices, ratings, licenses, or unverifiable claims. Keep tone warm, clear, and trustworthy. No Markdown.',
      user: JSON.stringify({
        task:
          entityType === 'destination' || entityType === 'attraction'
            ? 'Generate destination catalog copy for an admin form.'
            : entityType === 'announcement'
              ? 'Generate announcement message copy for an admin broadcast form.'
              : 'Generate listing copy fields for a provider form.',
        entityType,
        fields,
        draft,
        outputSchema:
          entityType === 'package'
            ? {
                description: 'string',
                inclusions: ['string'],
                exclusions: ['string'],
                includedAccommodation: 'string',
                includedGuide: 'string',
                itinerary: [{ day: 1, title: 'string', summary: 'string' }],
              }
            : entityType === 'hotel'
              ? {
                  description: 'string',
                  about: 'string',
                  highlights: ['string'],
                }
              : entityType === 'guide'
                ? { title: 'string', bio: 'string' }
                : entityType === 'destination'
                  ? { description: 'string', tagline: 'string' }
                  : entityType === 'attraction'
                    ? { description: 'string' }
                    : entityType === 'announcement'
                      ? { message: 'string' }
                      : { description: 'string' },
      }),
      temperature: 0.55,
      maxOutputTokens: 1800,
    });

    return {
      provider: 'gemini',
      model,
      copy: sanitizeCopy(entityType, data || {}, fields, draft),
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
