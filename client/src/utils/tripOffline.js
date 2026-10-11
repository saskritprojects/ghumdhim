const PREFIX = 'ghumdhim:trip:'

export function cacheTripOffline(trip) {
  if (!trip) return
  const id = trip.id || trip._id
  if (!id) return
  try {
    localStorage.setItem(
      `${PREFIX}${id}`,
      JSON.stringify({
        cachedAt: new Date().toISOString(),
        trip,
      })
    )
  } catch {
    /* quota / private mode */
  }
}

export function readTripOffline(id) {
  if (!id) return null
  try {
    const raw = localStorage.getItem(`${PREFIX}${id}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    return parsed?.trip || null
  } catch {
    return null
  }
}

export function listOfflineTripIds() {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith(PREFIX))
      .map((k) => k.slice(PREFIX.length))
  } catch {
    return []
  }
}
