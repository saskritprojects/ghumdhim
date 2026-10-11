/**
 * Haversine distance in km between two lat/lng points.
 */
export function haversineKm(lat1, lon1, lat2, lon2) {
  if (
    [lat1, lon1, lat2, lon2].some(
      (v) => v === null || v === undefined || Number.isNaN(Number(v))
    )
  ) {
    return Infinity;
  }
  const toRad = (d) => (Number(d) * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Rough road travel hours (~40 km/h average in Nepal hills). */
export function estimateTravelHours(km) {
  if (!Number.isFinite(km) || km === Infinity) return 6;
  return Math.max(0.5, km / 40);
}
