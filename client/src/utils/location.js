/**
 * Browser geolocation + Nominatim reverse geocode.
 */

export function getBrowserPosition(options = {}) {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported in this browser'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        }),
      (err) => {
        if (err?.code === 1) {
          reject(new Error('Location permission denied. Allow location access and try again.'))
        } else if (err?.code === 3) {
          reject(new Error('Location request timed out. Try again.'))
        } else {
          reject(new Error(err?.message || 'Could not get your location'))
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 20000,
        maximumAge: 60_000,
        ...options,
      }
    )
  })
}

function pickPlaceParts(address = {}) {
  const locality =
    address.city ||
    address.town ||
    address.village ||
    address.municipality ||
    address.suburb ||
    address.county ||
    address.hamlet ||
    ''
  const region = address.state || address.region || address.province || ''
  const country = address.country || ''
  return { locality, region, country }
}

/** City / region style name */
export function formatPlaceName(address = {}, fallback = '') {
  const { locality, region, country } = pickPlaceParts(address)
  const parts = [locality, region, country].filter(Boolean)
  if (parts.length) return parts.join(', ')
  return fallback
}

/** Street-level address for the active location chip */
export function formatStreetAddress(address = {}, fallback = '') {
  const road = [address.house_number, address.road || address.pedestrian || address.path || address.residential]
    .filter(Boolean)
    .join(' ')
  const area =
    address.neighbourhood ||
    address.suburb ||
    address.quarter ||
    address.city_district ||
    ''
  const city =
    address.city ||
    address.town ||
    address.village ||
    address.municipality ||
    ''
  const parts = [road, area, city].filter(Boolean)
  if (parts.length) return parts.join(', ')
  return formatPlaceName(address, fallback)
}

export async function reverseGeocodePlaceName(lat, lng, { street = false } = {}) {
  const url = new URL('https://nominatim.openstreetmap.org/reverse')
  url.searchParams.set('format', 'jsonv2')
  url.searchParams.set('lat', String(lat))
  url.searchParams.set('lon', String(lng))
  url.searchParams.set('zoom', street ? '18' : '14')
  url.searchParams.set('addressdetails', '1')

  const res = await fetch(url.toString(), {
    headers: {
      Accept: 'application/json',
    },
  })
  if (!res.ok) {
    throw new Error('Could not look up place name for this location')
  }
  const data = await res.json()
  const address = data?.address || {}
  const streetLabel = formatStreetAddress(
    address,
    data?.name || data?.display_name || ''
  )
  const placeLabel = formatPlaceName(
    address,
    data?.name || data?.display_name || ''
  )
  const location = street ? streetLabel || placeLabel : placeLabel || streetLabel
  if (!location) {
    throw new Error('Could not resolve a place name from your location')
  }
  return {
    location,
    streetAddress: streetLabel || placeLabel,
    placeName: placeLabel || streetLabel,
    displayName: data?.display_name || location,
    lat: Number(lat),
    lng: Number(lng),
    address,
  }
}

/** Detect GPS + resolve place / street label */
export async function detectUserPlace({ street = false } = {}) {
  const { lat, lng } = await getBrowserPosition()
  return reverseGeocodePlaceName(lat, lng, { street })
}

const LOCATION_COOKIE = 'ghumdhim_location_permission'
const LOCATION_COOKIE_MAX_AGE = 60 * 60 * 24 * 365 // 1 year

export function getLocationPermissionCookie() {
  if (typeof document === 'undefined') return null
  const match = document.cookie.match(
    new RegExp(`(?:^|; )${LOCATION_COOKIE}=([^;]*)`)
  )
  const value = match ? decodeURIComponent(match[1]) : null
  if (value === 'always' || value === 'denied') return value
  return null
}

export function setLocationPermissionCookie(value) {
  if (typeof document === 'undefined') return
  if (value !== 'always' && value !== 'denied') return
  document.cookie = `${LOCATION_COOKIE}=${encodeURIComponent(value)}; path=/; max-age=${LOCATION_COOKIE_MAX_AGE}; SameSite=Lax`
}

export function clearLocationPermissionCookie() {
  if (typeof document === 'undefined') return
  document.cookie = `${LOCATION_COOKIE}=; path=/; max-age=0; SameSite=Lax`
}
