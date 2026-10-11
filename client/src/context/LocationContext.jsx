import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  detectUserPlace,
  getLocationPermissionCookie,
  setLocationPermissionCookie,
} from '../utils/location'
import { useAuth } from './AuthContext'

const LocationContext = createContext(null)

/**
 * App-wide active GPS location (street address).
 * Cookie `ghumdhim_location_permission=always` auto-enables on load.
 */
export function LocationProvider({ children }) {
  const { isAuthenticated, updateProfile } = useAuth()
  const [permission, setPermission] = useState(() =>
    getLocationPermissionCookie()
  )
  const [status, setStatus] = useState('idle') // idle | loading | on | off
  const [streetAddress, setStreetAddress] = useState('')
  const [placeName, setPlaceName] = useState('')
  const [lat, setLat] = useState(null)
  const [lng, setLng] = useState(null)
  const [error, setError] = useState('')
  const syncingRef = useRef(false)

  const applyPlace = useCallback(
    async (place, { syncProfile = true } = {}) => {
      setStreetAddress(place.streetAddress || place.location || '')
      setPlaceName(place.placeName || place.location || '')
      setLat(place.lat)
      setLng(place.lng)
      setStatus('on')
      setError('')

      if (syncProfile && isAuthenticated && !syncingRef.current) {
        syncingRef.current = true
        try {
          await updateProfile({
            location: place.streetAddress || place.location,
            locationLat: place.lat,
            locationLng: place.lng,
          })
        } catch {
          /* non-blocking */
        } finally {
          syncingRef.current = false
        }
      }
    },
    [isAuthenticated, updateProfile]
  )

  const refresh = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const place = await detectUserPlace({ street: true })
      await applyPlace(place)
      return place
    } catch (err) {
      setStatus('off')
      setStreetAddress('')
      setPlaceName('')
      setLat(null)
      setLng(null)
      setError(err.message || 'Location unavailable')
      throw err
    }
  }, [applyPlace])

  /** Persist always-allow cookie and turn location on */
  const enableAlways = useCallback(async () => {
    setLocationPermissionCookie('always')
    setPermission('always')
    return refresh()
  }, [refresh])

  const denyLocation = useCallback(() => {
    setLocationPermissionCookie('denied')
    setPermission('denied')
    setStatus('off')
    setStreetAddress('')
    setPlaceName('')
    setLat(null)
    setLng(null)
    setError('Location permission denied')
  }, [])

  /** Click handler for the navbar location control */
  const toggleOrEnable = useCallback(async () => {
    if (status === 'on') {
      try {
        await refresh()
      } catch {
        /* error already stored */
      }
      return
    }
    try {
      await enableAlways()
    } catch {
      setLocationPermissionCookie('denied')
      setPermission('denied')
    }
  }, [status, refresh, enableAlways])

  useEffect(() => {
    const saved = getLocationPermissionCookie()
    setPermission(saved)
    if (saved !== 'always') {
      setStatus('off')
      return undefined
    }

    let cancelled = false
    ;(async () => {
      setStatus('loading')
      try {
        const place = await detectUserPlace({ street: true })
        if (!cancelled) await applyPlace(place)
      } catch (err) {
        if (!cancelled) {
          setStatus('off')
          setError(err.message || 'Location unavailable')
        }
      }
    })()

    return () => {
      cancelled = true
    }
    // Boot once when cookie says always-allow
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // After login, sync active GPS location into profile once
  useEffect(() => {
    if (!isAuthenticated || status !== 'on' || !streetAddress) return undefined
    if (syncingRef.current) return undefined
    let cancelled = false
    ;(async () => {
      syncingRef.current = true
      try {
        if (!cancelled) {
          await updateProfile({
            location: streetAddress,
            locationLat: lat,
            locationLng: lng,
          })
        }
      } catch {
        /* non-blocking */
      } finally {
        syncingRef.current = false
      }
    })()
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, status, streetAddress, lat, lng, updateProfile])

  const activeLocation = streetAddress || placeName || ''

  const value = useMemo(
    () => ({
      permission,
      status,
      active: status === 'on',
      loading: status === 'loading',
      streetAddress,
      placeName,
      activeLocation,
      location: activeLocation,
      lat,
      lng,
      error,
      refresh,
      enableAlways,
      denyLocation,
      toggleOrEnable,
    }),
    [
      permission,
      status,
      streetAddress,
      placeName,
      activeLocation,
      lat,
      lng,
      error,
      refresh,
      enableAlways,
      denyLocation,
      toggleOrEnable,
    ]
  )

  return (
    <LocationContext.Provider value={value}>{children}</LocationContext.Provider>
  )
}

export function useUserLocation() {
  const ctx = useContext(LocationContext)
  if (!ctx) {
    throw new Error('useUserLocation must be used within LocationProvider')
  }
  return ctx
}
