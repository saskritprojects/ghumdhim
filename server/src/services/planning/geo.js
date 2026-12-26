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
  if (!Number.isFinite(km) || km === Infinity) return null;
  return Math.max(0.5, km / 40);
}

/**
 * Planning estimate for shared road transport in NPR.
 * Short hops use a local transfer floor; longer legs scale with distance.
 */
export function estimateTransportCostNpr(km, travellers = 1) {
  if (!Number.isFinite(km) || km === Infinity || km <= 0) return 0;
  const people = Math.max(1, Number(travellers) || 1);
  const perPerson =
    km < 8 ? 400 : Math.max(500, Math.round(km * 12));
  return perPerson * people;
}
