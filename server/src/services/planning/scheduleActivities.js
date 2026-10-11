/**
 * Place activities onto itinerary days by destination match and duration.
 * @param {Array} days - day objects with destination ObjectId
 * @param {Array} activities - lean Activity docs
 * @param {object} options - { maxPerDay, prefs }
 */
import { scoreActivity } from './scoreActivities.js';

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

    // Smart ranking: choose the best-scoring activities for this destination.
    const ranked = [...pool]
      .map((a) => ({
        a,
        s: scoreActivity(a, prefs).score,
      }))
      .sort((x, y) => y.s - x.s);

    const picked = ranked.slice(0, maxPerDay).map((x) => x.a);
    picked.forEach((a) => used.add(String(a._id)));

    const items = [...(day.items || [])];
    let hour = 9;
    for (const act of picked) {
      const durationH = Number(act.durationHours) || 3;
      const startTime = `${String(hour).padStart(2, '0')}:00`;
      const endH = Math.min(20, hour + Math.ceil(durationH));
      const endTime = `${String(endH).padStart(2, '0')}:00`;
      items.push({
        type: 'activity',
        title: act.name,
        startTime,
        endTime,
        location: act.location || act.destination || '',
        cost: act.price || 0,
        lat: act.latitude ?? null,
        lng: act.longitude ?? null,
        refId: act._id,
        refModel: 'Activity',
      });
      hour = endH + 1;
    }

    return { ...day, items };
  });

  return result;
}
