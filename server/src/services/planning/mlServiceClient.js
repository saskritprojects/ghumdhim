/**
 * Optional client for the Python recommendation microservice.
 * When ML_SERVICE_URL is unset or the service is down, callers fall back
 * to local JSON model inference in mlModel.js / mlDestinationModel.js.
 */

function env(name, fallback = '') {
  const value = process.env[name];
  return value == null || value === '' ? fallback : String(value).trim();
}

export function getMlServiceUrl() {
  return env('ML_SERVICE_URL').replace(/\/$/, '');
}

export function isMlServiceConfigured() {
  return Boolean(getMlServiceUrl());
}

/**
 * Rank items via Python FastAPI service.
 * @param {'destination'|'hotel'|'guide'|'activity'} entity
 * @param {object[]} items
 * @param {object} prefs
 * @returns {Promise<null|{ok:boolean, mlActive:boolean, results:object[]}>}
 */
export async function rankWithMlService(entity, items, prefs = {}) {
  const base = getMlServiceUrl();
  if (!base || !Array.isArray(items) || items.length === 0) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);

  try {
    const res = await fetch(`${base}/v1/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ entity, prefs, items }),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data?.ok || !Array.isArray(data.results)) return null;
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function checkMlServiceHealth() {
  const base = getMlServiceUrl();
  if (!base) return { configured: false, ok: false };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(`${base}/health`, {
      method: 'GET',
      signal: controller.signal,
    });
    const data = await res.json().catch(() => null);
    return { configured: true, ok: Boolean(res.ok && data?.ok), data };
  } catch (error) {
    return { configured: true, ok: false, error: error.message };
  } finally {
    clearTimeout(timeout);
  }
}
