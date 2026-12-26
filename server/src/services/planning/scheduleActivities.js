/**
 * Place activities onto itinerary days by destination match and duration.
 * @param {Array} days - day objects with destination ObjectId
 * @param {Array} activities - lean Activity docs
 * @param {object} options - { maxPerDay, prefs }
 */
import { scoreActivity } from './scoreActivities.js';

function timeToMin(value) {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function minToTime(mins) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function occupiedBlocks(items = []) {
  return items
    .map((item) => {
      const start = timeToMin(item.startTime);
      if (start == null) return null;
      const end = timeToMin(item.endTime);
      return { start, end: end != null && end > start ? end : start + 60 };
    })
    .filter(Boolean)
    .sort((a, b) => a.start - b.start);
}

function findSlot(items, durationMin) {
  const blocks = occupiedBlocks(items);
  let cursor = 9 * 60;
  const dayEnd = 18 * 60;
  for (const block of blocks) {
    if (cursor + durationMin <= block.start - 15) return cursor;
    cursor = Math.max(cursor, block.end + 20);
  }
  if (cursor + durationMin <= dayEnd) return cursor;
  return null;
}

export function scheduleActivities(days = [], activities = [], options = {}) {
  const maxPerDay = options.maxPerDay || 2;
  const prefs = options.prefs || {};
  const byDestName = new Map();

  for (const act of activities) {
    const key = String(act.destination || '')
      .toLowerCase()
      .trim();
    if (!byDestName.has(key)) byDestName.set(key, []);
    byDestName.get(key).push(act);
  }

  const used = new Set();
  const result = days.map((day) => {
    const destName = String(
      day.destinationName || day.destination?.name || ''
    )
      .toLowerCase()
      .trim();
    const pool = (byDestName.get(destName) || []).filter(
      (a) => !used.has(String(a._id))
    );

    const ranked = [...pool]
      .map((a) => ({
        a,
        s: scoreActivity(a, prefs).score,
      }))
      .sort((x, y) => y.s - x.s);

    const items = [...(day.items || [])];
    const picked = ranked.slice(0, maxPerDay).map((x) => x.a);

    for (const act of picked) {
      const durationH = Number(act.durationHours);
      const durationMin = durationH > 0 ? Math.max(60, Math.round(durationH * 60)) : 120;
      const startMin = findSlot(items, durationMin);
      if (startMin == null) continue;
      used.add(String(act._id));
      items.push({
        type: 'activity',
        title: act.name,
        startTime: minToTime(startMin),
        endTime: minToTime(startMin + durationMin),
        location: act.location || act.destination || '',
        cost: act.price || 0,
        lat: act.latitude ?? null,
        lng: act.longitude ?? null,
        refId: act._id,
        refModel: 'Activity',
      });
    }

    return { ...day, items };
  });

  return result;
}
