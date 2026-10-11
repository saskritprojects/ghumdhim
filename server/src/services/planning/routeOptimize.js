import { haversineKm } from './geo.js';

/**
 * Nearest-neighbor route optimization from an optional start point.
 * @param {Array<{_id, latitude, longitude, name?}>} destinations
 * @param {{latitude?, longitude?}?} start
 * @returns {Array} ordered destinations
 */
export function optimizeRoute(destinations = [], start = null) {
  if (!destinations.length) return [];
  if (destinations.length === 1) return [...destinations];

  const remaining = [...destinations];
  const ordered = [];

  let currentLat = start?.latitude ?? remaining[0].latitude;
  let currentLng = start?.longitude ?? remaining[0].longitude;

  // If start provided, pick nearest first; else start with first item
  if (start?.latitude != null && start?.longitude != null) {
    remaining.sort(
      (a, b) =>
        haversineKm(currentLat, currentLng, a.latitude, a.longitude) -
        haversineKm(currentLat, currentLng, b.latitude, b.longitude)
    );
  }

  while (remaining.length) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < remaining.length; i += 1) {
      const d = remaining[i];
      const dist = haversineKm(
        currentLat,
        currentLng,
        d.latitude,
        d.longitude
      );
      const score = Number.isFinite(dist) ? dist : 9999 + i;
      if (score < bestDist) {
        bestDist = score;
        bestIdx = i;
      }
    }
    const next = remaining.splice(bestIdx, 1)[0];
    ordered.push(next);
    if (next.latitude != null && next.longitude != null) {
      currentLat = next.latitude;
      currentLng = next.longitude;
    }
  }

  return ordered;
}
