/**
 * Live weather + climate for GhumDhim.
 * Temperatures and forecasts come from Open-Meteo. Gemini only writes
 * travel advice from those measurements — it never invents the numbers.
 */
import {
  generateGeminiJson,
  isGeminiConfigured,
} from './ai/geminiClient.js';

const FORECAST_TTL_MS = 10 * 60 * 1000;
const CLIMATE_TTL_MS = 24 * 60 * 60 * 1000;
const GEOCODE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const forecastCache = new Map();
const climateCache = new Map();
const geocodeCache = new Map();

const SEASON_DEFS = [
  { name: 'Spring', months: 'Mar – May', monthIdx: [2, 3, 4] },
  { name: 'Summer', months: 'Jun – Aug', monthIdx: [5, 6, 7] },
  { name: 'Autumn', months: 'Sep – Nov', monthIdx: [8, 9, 10] },
  { name: 'Winter', months: 'Dec – Feb', monthIdx: [11, 0, 1] },
];

function cacheGet(map, key, ttl) {
  const hit = map.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > ttl) {
    map.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(map, key, value) {
  map.set(key, { at: Date.now(), value });
}

function coordKey(lat, lng) {
  return `${Number(lat).toFixed(3)},${Number(lng).toFixed(3)}`;
}

export function weatherCodeLabel(code) {
  const n = Number(code);
  if (!Number.isFinite(n)) return 'Current conditions';
  if (n === 0) return 'Clear sky';
  if (n <= 3) return 'Partly cloudy';
  if (n <= 48) return 'Foggy';
  if (n <= 57) return 'Drizzle';
  if (n <= 67) return 'Rain';
  if (n <= 77) return 'Snow';
  if (n <= 82) return 'Rain showers';
  if (n <= 86) return 'Snow showers';
  if (n <= 99) return 'Thunderstorm';
  return 'Current conditions';
}

function ruleSuggestion(forecast) {
  const current = forecast?.current || {};
  const code = Number(current.weather_code);
  const temp = Number(current.temperature_2m);
  const rainChance = Number(forecast?.daily?.precipitation_probability_max?.[0]);
  const precip = Number(current.precipitation);

  if ((Number.isFinite(code) && code >= 71) || temp <= 0) {
    return 'Cold or snowy conditions — pack warm layers and check mountain road status.';
  }
  if (
    (Number.isFinite(code) && code >= 61 && code < 80) ||
    precip > 0.2 ||
    rainChance >= 60
  ) {
    return 'Rain is likely — carry a jacket and allow extra time for hill roads.';
  }
  if (Number.isFinite(temp) && temp >= 30) {
    return 'Warm day — hydrate, use sun protection, and prefer morning outdoor plans.';
  }
  if (Number.isFinite(temp) && temp <= 8) {
    return 'Cool conditions — bring a warm layer for evenings and higher viewpoints.';
  }
  return 'Conditions look suitable for sightseeing. Recheck the forecast before mountain travel.';
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) {
    const error = new Error('Weather provider unavailable');
    error.status = 502;
    throw error;
  }
  return response.json();
}

const NEPAL_BOUNDS = {
  minLat: 26.3,
  maxLat: 30.5,
  minLng: 80.0,
  maxLng: 88.3,
};

let lastNominatimAt = 0;

export function isInNepal(lat, lng) {
  const parsedLat = Number(lat);
  const parsedLng = Number(lng);
  return (
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat >= NEPAL_BOUNDS.minLat &&
    parsedLat <= NEPAL_BOUNDS.maxLat &&
    parsedLng >= NEPAL_BOUNDS.minLng &&
    parsedLng <= NEPAL_BOUNDS.maxLng
  );
}

function nepalHit(hit) {
  if (!hit || hit.latitude == null || hit.longitude == null) return null;
  const latitude = Number(hit.latitude);
  const longitude = Number(hit.longitude);
  const country = String(hit.country_code || hit.country || '').toUpperCase();
  if (country && country !== 'NP' && country !== 'NEPAL') return null;
  if (!isInNepal(latitude, longitude)) return null;
  return {
    name: hit.name || hit.display_name || '',
    latitude,
    longitude,
    country: 'Nepal',
  };
}

async function geocodeOpenMeteo(query) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    query
  )}&count=10&language=en&format=json`;
  const data = await fetchJson(url);
  for (const hit of data?.results || []) {
    const value = nepalHit(hit);
    if (value) return value;
  }
  return null;
}

async function geocodeNominatim(query) {
  const wait = 1100 - (Date.now() - lastNominatimAt);
  if (wait > 0) {
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
  lastNominatimAt = Date.now();
  const url =
    'https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=np&q=' +
    encodeURIComponent(query);
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'GhumDhimFYP/1.0 (local development)',
      'Accept-Language': 'en',
    },
  });
  if (!response.ok) return null;
  const rows = await response.json();
  for (const hit of rows || []) {
    const value = nepalHit({
      ...hit,
      latitude: hit.lat,
      longitude: hit.lon,
      country_code: 'NP',
    });
    if (value) return value;
  }
  return null;
}

function placeKey(hit) {
  return `${Number(hit.latitude).toFixed(4)},${Number(hit.longitude).toFixed(4)}`;
}

async function collectOpenMeteoHits(query) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    query
  )}&count=8&language=en&format=json`;
  const data = await fetchJson(url);
  return (data?.results || []).map(nepalHit).filter(Boolean);
}

async function collectNominatimHits(query) {
  const wait = 1100 - (Date.now() - lastNominatimAt);
  if (wait > 0) {
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
  lastNominatimAt = Date.now();
  const url =
    'https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=np&q=' +
    encodeURIComponent(query);
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'GhumDhimFYP/1.0 (local development)',
      'Accept-Language': 'en',
    },
  });
  if (!response.ok) return [];
  const rows = await response.json();
  return (rows || [])
    .map((hit) =>
      nepalHit({
        ...hit,
        name: hit.display_name || hit.name,
        latitude: hit.lat,
        longitude: hit.lon,
        country_code: 'NP',
      })
    )
    .filter(Boolean);
}

export async function searchPlaces(name, limit = 6) {
  const query = String(name || '').trim();
  if (!query) return [];
  const variants = [query];
  if (!/nepal/i.test(query)) variants.push(`${query} Nepal`);

  const seen = new Set();
  const items = [];
  const pushHits = (hits) => {
    for (const hit of hits) {
      const key = placeKey(hit);
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(hit);
      if (items.length >= limit) return true;
    }
    return false;
  };

  try {
    for (const variant of variants) {
      if (pushHits(await collectOpenMeteoHits(variant))) return items;
    }
    for (const variant of variants) {
      if (pushHits(await collectNominatimHits(variant))) return items;
    }
  } catch {
    return items;
  }
  return items;
}

export async function geocodePlace(name) {
  const query = String(name || '').trim();
  if (!query) return null;
  const key = query.toLowerCase();
  const cached = cacheGet(geocodeCache, key, GEOCODE_TTL_MS);
  if (cached) return cached;

  const variants = [query];
  if (!/nepal/i.test(query)) variants.push(`${query} Nepal`);

  try {
    for (const variant of variants) {
      const openMeteo = await geocodeOpenMeteo(variant);
      if (openMeteo) {
        cacheSet(geocodeCache, key, openMeteo);
        return openMeteo;
      }
    }
    for (const variant of variants) {
      const osm = await geocodeNominatim(variant);
      if (osm) {
        cacheSet(geocodeCache, key, osm);
        return osm;
      }
    }
    const searched = await searchPlaces(query, 1);
    if (searched[0]) {
      cacheSet(geocodeCache, key, searched[0]);
      return searched[0];
    }
    return null;
  } catch {
    return null;
  }
}

export async function pinFromPlace(...parts) {
  const query = parts
    .map((part) => String(part || '').trim())
    .filter(Boolean)
    .join(', ');
  if (!query) return null;
  return geocodePlace(/nepal/i.test(query) ? query : `${query}, Nepal`);
}

export async function resolveCoords({ lat, lng, place } = {}) {
  const parsedLat = Number(lat);
  const parsedLng = Number(lng);
  if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
    return {
      latitude: parsedLat,
      longitude: parsedLng,
      place: String(place || '').trim() || null,
    };
  }
  const geo = await geocodePlace(place);
  if (!geo) return null;
  return {
    latitude: geo.latitude,
    longitude: geo.longitude,
    place: geo.name,
  };
}

export async function getForecast(lat, lng) {
  const key = coordKey(lat, lng);
  const cached = cacheGet(forecastCache, key, FORECAST_TTL_MS);
  if (cached) return cached;

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,cloud_cover' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max' +
    '&timezone=auto&forecast_days=7';

  const data = await fetchJson(url);
  const payload = {
    latitude: Number(lat),
    longitude: Number(lng),
    timezone: data.timezone || 'auto',
    current: data.current || null,
    daily: data.daily || null,
    label: weatherCodeLabel(data.current?.weather_code),
    source: 'open-meteo',
    observedAt: data.current?.time || null,
  };
  cacheSet(forecastCache, key, payload);
  return payload;
}

function round1(n) {
  return Math.round(Number(n) * 10) / 10;
}

function seasonTone({ avgMax, avgMin, precipMm, name }) {
  if (name === 'Winter' || avgMax <= 12) return 'cold';
  if (name === 'Summer' || precipMm >= 250) return 'warm';
  if (avgMin >= 8 && avgMax <= 28 && precipMm < 180) return 'best';
  return 'good';
}

export async function getSeasonalClimate(lat, lng) {
  const key = coordKey(lat, lng);
  const cached = cacheGet(climateCache, key, CLIMATE_TTL_MS);
  if (cached) return cached;

  const end = new Date();
  end.setUTCDate(end.getUTCDate() - 7);
  const start = new Date(end);
  start.setUTCFullYear(start.getUTCFullYear() - 3);
  const iso = (d) => d.toISOString().slice(0, 10);

  const url =
    `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}` +
    `&start_date=${iso(start)}&end_date=${iso(end)}` +
    '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto';

  const data = await fetchJson(url);
  const times = data?.daily?.time || [];
  const maxes = data?.daily?.temperature_2m_max || [];
  const mins = data?.daily?.temperature_2m_min || [];
  const precip = data?.daily?.precipitation_sum || [];

  const buckets = SEASON_DEFS.map((season) => ({
    ...season,
    maxSum: 0,
    minSum: 0,
    precipSum: 0,
    count: 0,
  }));

  for (let i = 0; i < times.length; i += 1) {
    const month = Number(String(times[i]).slice(5, 7)) - 1;
    const bucket = buckets.find((s) => s.monthIdx.includes(month));
    if (!bucket) continue;
    const max = Number(maxes[i]);
    const min = Number(mins[i]);
    if (!Number.isFinite(max) || !Number.isFinite(min)) continue;
    bucket.maxSum += max;
    bucket.minSum += min;
    bucket.precipSum += Number(precip[i]) || 0;
    bucket.count += 1;
  }

  const seasons = buckets
    .filter((b) => b.count > 0)
    .map((b) => {
      const avgMax = b.maxSum / b.count;
      const avgMin = b.minSum / b.count;
      const years = Math.max(1, b.count / 90);
      const precipMm = b.precipSum / years;
      return {
        name: b.name,
        months: b.months,
        temp: `${Math.round(avgMin)}–${Math.round(avgMax)}°C`,
        tone: seasonTone({
          avgMax,
          avgMin,
          precipMm,
          name: b.name,
        }),
        monthNumbers: b.monthIdx.map((idx) => idx + 1),
        avgMax: round1(avgMax),
        avgMin: round1(avgMin),
        precipMm: Math.round(precipMm),
      };
    });

  const winter = seasons.find((s) => s.name === 'Winter');
  const summer = seasons.find((s) => s.name === 'Summer');
  const temperatureSummary =
    winter && summer
      ? `${winter.temp.replace('°C', '')} to ${summer.temp} typical yearly range`
      : seasons[0]?.temp || '';

  const payload = {
    seasons,
    temperatureSummary,
    source: 'open-meteo-archive',
    range: { start: iso(start), end: iso(end) },
  };
  cacheSet(climateCache, key, payload);
  return payload;
}

async function aiAdvice(forecast, placeName) {
  if (!isGeminiConfigured() || !forecast?.current) return null;
  try {
    const { data, model } = await generateGeminiJson({
      system:
        'You write concise Nepal travel advice from live weather measurements. Use ONLY the supplied numbers and conditions. Never invent temperatures, rainfall, or forecasts. Return strict JSON only.',
      user: JSON.stringify({
        place: placeName || 'Nepal',
        current: forecast.current,
        label: forecast.label,
        nextDays: (forecast.daily?.time || []).slice(0, 3).map((day, i) => ({
          date: day,
          max: forecast.daily.temperature_2m_max?.[i],
          min: forecast.daily.temperature_2m_min?.[i],
          rainChance: forecast.daily.precipitation_probability_max?.[i],
          code: forecast.daily.weather_code?.[i],
        })),
        outputSchema: {
          suggestion: 'one or two practical sentences, max 220 characters',
          packing: ['short packing item'],
        },
      }),
      temperature: 0.25,
      maxOutputTokens: 400,
    });
    const suggestion = String(data?.suggestion || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 240);
    const packing = Array.isArray(data?.packing)
      ? data.packing
          .map((item) => String(item || '').trim())
          .filter(Boolean)
          .slice(0, 6)
      : [];
    if (!suggestion) return null;
    return { suggestion, packing, model, provider: 'gemini' };
  } catch {
    return null;
  }
}

export async function getWeatherReport({ lat, lng, place } = {}) {
  const coords = await resolveCoords({ lat, lng, place });
  if (!coords) {
    const error = new Error('lat and lng, or a place name, are required');
    error.status = 400;
    throw error;
  }

  const forecast = await getForecast(coords.latitude, coords.longitude);
  const fallback = ruleSuggestion(forecast);
  const ai = await aiAdvice(forecast, coords.place || place);

  return {
    ...forecast,
    place: coords.place || place || null,
    suggestion: ai?.suggestion || fallback,
    packing: ai?.packing || [],
    adviceProvider: ai?.provider || 'rules',
    adviceModel: ai?.model || null,
  };
}
