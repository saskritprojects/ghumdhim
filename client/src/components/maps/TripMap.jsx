import { useEffect, useState } from 'react'
import 'leaflet/dist/leaflet.css'

/**
 * OSM map: numbered stop circles, optional route line, optional user location.
 */
export default function TripMap({
  markers = [],
  center = [27.7172, 85.324],
  zoom = 8,
  className = 'h-64 w-full rounded-gd-xl',
  showRoute = false,
  showUserLocation = false,
}) {
  const [maps, setMaps] = useState(null)
  const [userPos, setUserPos] = useState(null)

  useEffect(() => {
    if (typeof window === 'undefined') return undefined
    let cancelled = false

    async function load() {
      const rl = await import('react-leaflet')
      if (!cancelled) {
        setMaps(rl)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!showUserLocation || typeof navigator === 'undefined') return undefined
    if (!navigator.geolocation) return undefined
    const id = navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserPos([pos.coords.latitude, pos.coords.longitude])
      },
      () => setUserPos(null),
      { enableHighAccuracy: true, timeout: 8000 }
    )
    return () => {
      void id
    }
  }, [showUserLocation])

  if (!maps) {
    return (
      <div
        className={`${className} flex items-center justify-center border border-line bg-surface text-muted gd-caption`}
      >
        Loading map…
      </div>
    )
  }

  const { MapContainer, TileLayer, CircleMarker, Tooltip, Polyline } = maps
  const points = markers.filter(
    (m) => Number.isFinite(Number(m.lat)) && Number.isFinite(Number(m.lng))
  )
  const mapCenter = userPos
    ? userPos
    : points.length > 0
      ? [Number(points[0].lat), Number(points[0].lng)]
      : center

  const routePositions = showRoute
    ? points.map((m) => [Number(m.lat), Number(m.lng)])
    : []

  return (
    <div className={`${className} overflow-hidden border border-line`}>
      <MapContainer
        center={mapCenter}
        zoom={zoom}
        style={{ height: '100%', width: '100%' }}
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {routePositions.length > 1 ? (
          <Polyline
            positions={routePositions}
            pathOptions={{ color: '#4c7733', weight: 3 }}
          />
        ) : null}
        {points.map((m, i) => (
          <CircleMarker
            key={m.id || i}
            center={[Number(m.lat), Number(m.lng)]}
            radius={9}
            pathOptions={{
              color: '#2f5d28',
              fillColor: '#4c7733',
              fillOpacity: 0.92,
              weight: 2,
            }}
          >
            <Tooltip direction="top" offset={[0, -8]} opacity={1}>
              {i + 1}
              {m.label ? ` · ${m.label}` : ''}
            </Tooltip>
          </CircleMarker>
        ))}
        {userPos ? (
          <CircleMarker
            center={userPos}
            radius={8}
            pathOptions={{
              color: '#1d4f7a',
              fillColor: '#3b82b8',
              fillOpacity: 0.9,
              weight: 2,
            }}
          >
            <Tooltip direction="top" offset={[0, -8]} opacity={1}>
              Your current location
            </Tooltip>
          </CircleMarker>
        ) : null}
      </MapContainer>
    </div>
  )
}
