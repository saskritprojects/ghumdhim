import { useEffect, useState } from 'react'
import 'leaflet/dist/leaflet.css'

/**
 * OSM map: markers, optional route polyline, optional user location.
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
      const L = await import('leaflet')
      const rl = await import('react-leaflet')

      delete L.Icon.Default.prototype._getIconUrl
      L.Icon.Default.mergeOptions({
        iconRetinaUrl:
          'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
        iconUrl:
          'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
        shadowUrl:
          'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
      })

      if (!cancelled) {
        setMaps({ L, ...rl })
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
      /* getCurrentPosition has no cancel; noop */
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

  const { MapContainer, TileLayer, Marker, Popup, Polyline } = maps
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
          <Marker key={m.id || i} position={[Number(m.lat), Number(m.lng)]}>
            {m.label ? <Popup>{m.label}</Popup> : null}
          </Marker>
        ))}
        {userPos ? (
          <Marker position={userPos}>
            <Popup>Your current location</Popup>
          </Marker>
        ) : null}
      </MapContainer>
    </div>
  )
}
