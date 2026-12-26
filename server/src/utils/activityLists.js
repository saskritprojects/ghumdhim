export function normalizeActivityLines(value, maxItems = 12, maxLen = 160) {
  const source = Array.isArray(value)
    ? value
    : String(value || '')
        .split(/\r?\n|\\n/)
        .map((item) => item.trim());
  const seen = new Set();
  const out = [];
  for (const raw of source) {
    const text = String(raw || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, maxLen);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length >= maxItems) break;
  }
  return out;
}

export function applyActivityLists(activity, body = {}) {
  if (body.highlights !== undefined) {
    activity.highlights = normalizeActivityLines(body.highlights, 3);
  }
  if (body.includes !== undefined) {
    activity.includes = normalizeActivityLines(body.includes, 3);
  }
  if (body.excludes !== undefined) {
    activity.excludes = normalizeActivityLines(body.excludes, 3);
  }
}
