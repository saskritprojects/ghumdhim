/** WMO weather codes → short label */
export function weatherCodeLabel(code) {
  const n = Number(code)
  if (!Number.isFinite(n)) return 'Current conditions'
  if (n === 0) return 'Clear sky'
  if (n <= 3) return 'Partly cloudy'
  if (n <= 48) return 'Foggy'
  if (n <= 57) return 'Drizzle'
  if (n <= 67) return 'Rain'
  if (n <= 77) return 'Snow'
  if (n <= 82) return 'Rain showers'
  if (n <= 86) return 'Snow showers'
  if (n <= 99) return 'Thunderstorm'
  return 'Current conditions'
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  const hours = Math.floor(total / 3600)
  const minutes = Math.round((total % 3600) / 60)
  if (hours <= 0) return `${Math.max(1, minutes)} min`
  if (minutes === 0) return `${hours} hr`
  return `${hours} hr ${minutes} min`
}

export function formatDistanceKm(meters) {
  const km = (Number(meters) || 0) / 1000
  if (km < 1) return `${Math.round(km * 1000)} m`
  if (km < 10) return `${km.toFixed(1)} km`
  return `${Math.round(km)} km`
}

function toRad(deg) {
  return (deg * Math.PI) / 180
}

/** Straight-line distance in meters */
export function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

/**
 * Driving estimate via public OSRM, with road-speed fallback.
 */
export async function estimateTravelTime({
  fromLat,
  fromLng,
  toLat,
  toLng,
} = {}) {
  const a = Number(fromLat)
  const b = Number(fromLng)
  const c = Number(toLat)
  const d = Number(toLng)
  if (![a, b, c, d].every(Number.isFinite)) {
    throw new Error('Coordinates required')
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${b},${a};${d},${c}?overview=false`
    const res = await fetch(url)
    if (res.ok) {
      const data = await res.json()
      const route = data?.routes?.[0]
      if (route?.duration != null) {
        return {
          durationSeconds: route.duration,
          distanceMeters: route.distance ?? null,
          source: 'osrm',
        }
      }
    }
  } catch {
    /* fall through */
  }

  // Nepal mountain/road fallback ~35 km/h average on winding routes
  const straight = haversineMeters(a, b, c, d)
  const roadFactor = 1.45
  const distanceMeters = straight * roadFactor
  const durationSeconds = (distanceMeters / 1000 / 35) * 3600
  return {
    durationSeconds,
    distanceMeters,
    source: 'estimate',
  }
}
