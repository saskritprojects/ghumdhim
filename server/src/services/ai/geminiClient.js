import crypto from 'crypto';

/**
 * Free-tier friendly Gemini client for GhumDhim.
 *
 * Gemini 3.5 Flash Lite (recommended on free tier):
 *   ~15 RPM · 250K TPM · ~500 RPD
 * Full Flash models are much tighter (~5 RPM · ~20 RPD) — avoid for demos.
 */
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const REQUEST_TIMEOUT_MS = 28000;
const MAX_CONCURRENT = Math.max(
  1,
  Number(process.env.GEMINI_MAX_CONCURRENT) || 2
);
const TARGET_RPM = Math.max(
  1,
  Number(process.env.GEMINI_TARGET_RPM) || 12
);
const CACHE_TTL_MS = Math.max(
  0,
  Number(process.env.GEMINI_CACHE_TTL_MS) || 90_000
);

const recentStarts = [];
const cache = new Map();
let active = 0;
const waitQueue = [];

export function getGeminiConfig() {
  return {
    apiKey: String(process.env.GEMINI_API_KEY || '').trim(),
    model: String(process.env.GEMINI_MODEL || DEFAULT_MODEL).trim(),
  };
}

export function isGeminiConfigured() {
  return Boolean(getGeminiConfig().apiKey);
}

/**
 * Lightweight key/model check. Uses models.get so startup does not
 * consume generateContent quota.
 */
export async function checkGeminiConnection() {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) return { configured: false, ok: false, model };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}`,
      {
        method: 'GET',
        headers: { 'x-goog-api-key': apiKey },
        signal: controller.signal,
      }
    );
    const data = await response.json().catch(() => ({}));
    return {
      configured: true,
      ok: Boolean(response.ok && data?.name),
      model,
      status: response.status,
    };
  } catch {
    return { configured: true, ok: false, model };
  } finally {
    clearTimeout(timer);
  }
}

function extractText(payload) {
  const parts = payload?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .map((part) => (typeof part?.text === 'string' ? part.text : ''))
    .join('')
    .trim();
}

function pruneWindow(now = Date.now()) {
  while (recentStarts.length && now - recentStarts[0] > 60_000) {
    recentStarts.shift();
  }
}

function cacheKey({
  system,
  user,
  history,
  temperature,
  maxOutputTokens,
  json,
  model,
}) {
  return crypto
    .createHash('sha1')
    .update(
      JSON.stringify({
        system,
        user,
        history: history || [],
        temperature,
        maxOutputTokens,
        json: Boolean(json),
        model,
      })
    )
    .digest('hex');
}

export function normalizeGeminiHistory(history) {
  if (!Array.isArray(history)) return [];

  const turns = [];
  for (const item of history.slice(-16)) {
    const rawRole = String(item?.role || '').toLowerCase();
    const role =
      rawRole === 'assistant' || rawRole === 'model'
        ? 'model'
        : rawRole === 'user'
          ? 'user'
          : null;
    const text = String(item?.text || item?.content || '')
      .trim()
      .slice(0, 4000);
    if (!role || !text) continue;

    const last = turns[turns.length - 1];
    if (last?.role === role) {
      last.parts[0].text = `${last.parts[0].text}\n${text}`.slice(0, 4000);
    } else {
      turns.push({ role, parts: [{ text }] });
    }
  }

  while (turns.length && turns[0].role !== 'user') turns.shift();
  if (turns.length && turns[turns.length - 1].role === 'user') turns.pop();
  return turns;
}

function readCache(key) {
  if (!CACHE_TTL_MS) return null;
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function writeCache(key, value) {
  if (!CACHE_TTL_MS) return;
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  if (cache.size > 200) {
    const first = cache.keys().next().value;
    cache.delete(first);
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function acquireSlot() {
  while (true) {
    pruneWindow();
    if (active < MAX_CONCURRENT && recentStarts.length < TARGET_RPM) {
      active += 1;
      recentStarts.push(Date.now());
      return;
    }
    await new Promise((resolve) => waitQueue.push(resolve));
  }
}

function releaseSlot() {
  active = Math.max(0, active - 1);
  const next = waitQueue.shift();
  if (next) next();
}

async function runGenerateContent({
  system,
  user,
  history = [],
  temperature = 0.5,
  maxOutputTokens = 1024,
  json = false,
}) {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) {
    const error = new Error('GEMINI_API_KEY is not configured');
    error.status = 503;
    throw error;
  }

  const priorTurns = normalizeGeminiHistory(history);
  const key = cacheKey({
    system,
    user,
    history: priorTurns,
    temperature,
    maxOutputTokens,
    json,
    model,
  });
  const cached = readCache(key);
  if (cached) {
    return { ...cached, cached: true };
  }

  await acquireSlot();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let attempt = 0;
    while (attempt < 2) {
      attempt += 1;
      let response;
      try {
        response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: String(system || '') }] },
            contents: [
              ...priorTurns,
              {
                role: 'user',
                parts: [{ text: String(user || '') }],
              },
            ],
            generationConfig: {
              temperature,
              maxOutputTokens,
              ...(json ? { responseMimeType: 'application/json' } : {}),
            },
          }),
        });
      } catch (error) {
        if (error?.name === 'AbortError') {
          const timeout = new Error('Gemini timed out — try again in a moment');
          timeout.status = 504;
          throw timeout;
        }
        throw error;
      }

      const data = await response.json().catch(() => ({}));
      if (response.status === 429 && attempt < 2) {
        await delay(1500 * attempt);
        continue;
      }
      if (!response.ok) {
        const error = new Error(
          data?.error?.message ||
            data?.message ||
            `Gemini request failed (${response.status})`
        );
        error.status =
          response.status >= 400 && response.status < 600
            ? response.status
            : 502;
        error.data = data;
        throw error;
      }

      const text = extractText(data);
      if (!text) {
        const error = new Error(
          `Gemini returned no text (${
            data?.candidates?.[0]?.finishReason || 'empty'
          })`
        );
        error.status = 502;
        throw error;
      }

      const result = { text, model, raw: data, cached: false };
      writeCache(key, { text, model, raw: data });
      return result;
    }

    const error = new Error('Gemini rate limit exceeded');
    error.status = 429;
    throw error;
  } finally {
    clearTimeout(timer);
    releaseSlot();
  }
}

export async function generateGeminiContent(options) {
  return runGenerateContent(options);
}

export async function generateGeminiJson(options) {
  const { text, model, cached } = await generateGeminiContent({
    ...options,
    json: true,
  });
  const clean = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return { data: JSON.parse(clean), model, cached: Boolean(cached) };
  } catch {
    const error = new Error('Gemini returned invalid structured data');
    error.status = 502;
    throw error;
  }
}

export function getGeminiQuotaHints() {
  return {
    recommendedModel: DEFAULT_MODEL,
    why: 'Flash Lite has ~500 requests/day on free tier vs ~20/day for full Flash models.',
    softLimits: {
      maxConcurrent: MAX_CONCURRENT,
      targetRpm: TARGET_RPM,
      cacheTtlMs: CACHE_TTL_MS,
    },
  };
}
