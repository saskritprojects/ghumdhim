/**
 * Google Gemini travel assistant for GhumDhim.
 * Uses the Generative Language REST API (no SDK required).
 */
import {
  generateGeminiContent,
  isGeminiConfigured,
} from './geminiClient.js';

export { isGeminiConfigured };

function buildSystemInstruction() {
  return [
    'You are the GhumDhim travel assistant for Nepal tourism.',
    'Help tourists with destinations, seasons, budgets (NPR), treks, hotels, guides, activities, packages, itineraries, festivals, permits, packing, and safety.',
    'Be practical, concise, and friendly. Prefer short paragraphs or bullet lists.',
    'You may use light Markdown: **bold** for product or place names, bullet lists with - , and numbered steps when helpful.',
    'When useful, mention that travellers can book verified hotels, guides, activities, and packages on GhumDhim.',
    'Do not invent live prices, flight statuses, or permit rules as official fact — give typical ranges and advise verifying before travel.',
    'If the user shares trip context (budget, interests, style, destination, trip title), use it.',
    'Reply in clear English unless the user writes in another language, then match them.',
  ].join(' ');
}

function buildUserPrompt(message, context = {}) {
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

  return `${contextBlock}Traveller question:\n${String(message || '').trim()}`;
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

export async function chat({ message, context = {} }) {
  const text = String(message || '').trim();
  if (!text) {
    return {
      reply:
        'Ask me anything about travelling in Nepal — destinations, seasons, budgets, hotels, or guides.',
      sources: sourcesFromContext(context),
      provider: 'gemini',
    };
  }

  const { text: reply, model } = await generateGeminiContent({
    system: buildSystemInstruction(),
    user: buildUserPrompt(text, context),
    temperature: 0.7,
    maxOutputTokens: 1024,
  });

  return {
    reply,
    sources: sourcesFromContext(context),
    provider: 'gemini',
    model,
  };
}
