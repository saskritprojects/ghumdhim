/**
 * Google Gemini travel assistant for GhumDhim.
 * Uses the Generative Language REST API (no SDK required).
 */
import {
  generateGeminiContent,
  isGeminiConfigured,
} from './geminiClient.js';
import { getWeatherReport } from '../weatherService.js';
import { getUpcomingHolidays } from '../upcomingHolidays.js';

export { isGeminiConfigured };

function buildSystemInstruction() {
  return [
    'You are the GhumDhim travel assistant for Nepal tourism.',
    'Help tourists with destinations, seasons, budgets (NPR), treks, hotels, guides, activities, packages, itineraries, festivals, permits, packing, and safety.',
    'Be practical, concise, and friendly. Prefer short paragraphs or bullet lists.',
    'You may use light Markdown: **bold** for product or place names, bullet lists with - , and numbered steps when helpful.',
    'When useful, mention that travellers can book verified hotels, guides, activities, and packages on GhumDhim.',
    'Do not invent live prices, flight statuses, weather readings, holiday dates, or permit rules as official fact — give typical ranges and advise verifying before travel.',
    'When LIVE WEATHER or LIVE HOLIDAYS blocks are provided, treat those numbers and dates as authoritative.',
    'If the user shares trip context (budget, interests, style, destination, trip title), use it.',
    'Reply in clear English unless the user writes in another language, then match them.',
    'The chat UI already showed a one-time welcome greeting. Never introduce yourself, never open with Namaste, Hello, or Hi, and never say you are the GhumDhim travel assistant.',
    'Answer the latest traveller question directly. Use earlier turns in this conversation when the question refers to them.',
  ].join(' ');
}

function stripSelfIntro(reply) {
  const original = String(reply || '').trim();
  if (!original) return original;

  const paragraphs = original.split(/\n{2,}/);
  const intro =
    /^(namaste\b|hello\b|hi\b|welcome\b).{0,80}(ghumdhim|travel assistant|\bi am\b|\bi'm\b)/i;

  if (paragraphs.length > 1 && intro.test(paragraphs[0]) && paragraphs[0].length < 500) {
    const rest = paragraphs.slice(1).join('\n\n').trim();
    if (rest) return rest;
  }

  const stripped = original
    .replace(
      /^(?:Namaste[!.,]?\s*)?(?:I am|I'm)\s+(?:your |the )?GhumDhim travel assistant[^.!?\n]*[.!?]\s*/i,
      ''
    )
    .trim();

  return stripped || original;
}

function buildUserPrompt(message, context = {}, liveBlock = '') {
  const bits = [];
  if (context.destinationName) bits.push(`Destination focus: ${context.destinationName}`);
  if (context.tripTitle) bits.push(`Trip: ${context.tripTitle}`);
  if (context.budget != null && context.budget !== '') {
    bits.push(`Budget: NPR ${context.budget}`);
  }
  if (Array.isArray(context.interests) && context.interests.length) {
    bits.push(`Interests: ${context.interests.join(', ')}`);
  }
  if (context.travelStyle) bits.push(`Travel style: ${context.travelStyle}`);
  if (context.days) bits.push(`Days: ${context.days}`);
  if (context.month) bits.push(`Travel month: ${context.month}`);

  const contextBlock = bits.length
    ? `Traveller context:\n- ${bits.join('\n- ')}\n\n`
    : '';

  return `${contextBlock}${liveBlock}Traveller question:\n${String(message || '').trim()}`;
}

async function liveFacts(message, context = {}) {
  const text = String(message || '');
  const wantsWeather = /weather|temperature|rain|forecast|cold|hot|season|pack|climate/i.test(
    text
  );
  const wantsHolidays = /festival|holiday|dashain|tihar|christmas|calendar|when to/i.test(
    text
  );
  const blocks = [];

  if (wantsWeather || context.destinationName) {
    try {
      const weather = await getWeatherReport({
        lat: context.lat,
        lng: context.lng,
        place: context.destinationName || 'Kathmandu',
      });
      blocks.push(
        `LIVE WEATHER for ${weather.place || context.destinationName || 'Kathmandu'} (authoritative):\n` +
          JSON.stringify({
            observedAt: weather.observedAt,
            label: weather.label,
            current: weather.current,
            daily: weather.daily,
            suggestion: weather.suggestion,
            source: weather.source,
          })
      );
    } catch {
      /* keep assistant available if weather lookup fails */
    }
  }

  if (wantsHolidays) {
    try {
      const upcoming = await getUpcomingHolidays({ limit: 5 });
      blocks.push(
        'LIVE HOLIDAYS from the Nepal calendar (authoritative dates):\n' +
          JSON.stringify(
            (upcoming.holidays || []).map((h) => ({
              name: h.name,
              nepaliName: h.nepaliName,
              dates: h.dateRangeAd,
              bs: h.dateRangeBs,
              daysLeft: h.daysLeft,
            }))
          )
      );
    } catch {
      /* ignore calendar lookup failures */
    }
  }

  return blocks.length ? `${blocks.join('\n\n')}\n\n` : '';
}

function sourcesFromContext(context = {}) {
  const sources = [{ type: 'model', label: 'Gemini' }];
  if (context.destinationName) {
    sources.push({ type: 'context', label: context.destinationName });
  }
  if (context.tripTitle) {
    sources.push({ type: 'context', label: context.tripTitle });
  }
  return sources;
}

export async function chat({ message, context = {}, history = [] }) {
  const text = String(message || '').trim();
  if (!text) {
    return {
      reply:
        'Ask me anything about travelling in Nepal — destinations, seasons, budgets, hotels, or guides.',
      sources: sourcesFromContext(context),
      provider: 'gemini',
    };
  }

  const liveBlock = await liveFacts(text, context);
  const { text: reply, model } = await generateGeminiContent({
    system: buildSystemInstruction(),
    user: buildUserPrompt(text, context, liveBlock),
    history,
    temperature: 0.4,
    maxOutputTokens: 1024,
  });

  return {
    reply: stripSelfIntro(reply),
    sources: sourcesFromContext(context),
    provider: 'gemini',
    model,
  };
}
