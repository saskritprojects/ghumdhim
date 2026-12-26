import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, Star } from 'lucide-react'
import PolicyDisplay from '../bookings/PolicyDisplay'
import TripMap from '../maps/TripMap'
import AvatarImage from '../ui/AvatarImage'

export function GuideMapCard({ guide, weather }) {
  const [mapActive, setMapActive] = useState(false)

  useEffect(() => {
    setMapActive(false)
  }, [guide?._id])

  useEffect(() => {
    if (!mapActive) return undefined
    const onScroll = () => setMapActive(false)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [mapActive])

  if (!guide) return null

  const hasCoords =
    Number.isFinite(Number(guide.latitude)) &&
    Number.isFinite(Number(guide.longitude))

  const mapQuery = encodeURIComponent(
    guide.meetingPointDefault ||
      guide.location ||
      `${guide.name}, Nepal`
  )
  const mapSrc = hasCoords
    ? `https://maps.google.com/maps?q=${guide.latitude},${guide.longitude}&z=14&output=embed`
    : `https://maps.google.com/maps?q=${mapQuery}&z=13&output=embed`

  return (
    <div className="gd-gdet-map">
      <div
        className="gd-gdet-map-canvas"
        onMouseLeave={() => setMapActive(false)}
      >
        {hasCoords ? (
          <TripMap
            markers={[
              {
                id: guide._id,
                lat: guide.latitude,
                lng: guide.longitude,
                label: guide.name,
              },
            ]}
            zoom={13}
            className={`gd-gdet-map-frame ${mapActive ? 'gd-gdet-map-live' : ''}`}
          />
        ) : (
          <iframe
            title={`${guide.name} map`}
            src={mapSrc}
            className={`gd-gdet-map-frame ${mapActive ? 'gd-gdet-map-live' : ''}`}
            loading="lazy"
            tabIndex={mapActive ? 0 : -1}
            referrerPolicy="no-referrer-when-downgrade"
          />
        )}
        {!mapActive ? (
          <button
            type="button"
            onClick={() => setMapActive(true)}
            className="gd-gdet-map-lock"
            aria-label="Click to interact with map"
          >
            <span className="gd-gdet-map-hint">
              <MapPin className="h-3.5 w-3.5" />
              Click to explore map
            </span>
          </button>
        ) : null}
      </div>
      {weather?.current ? (
        <div className="gd-gdet-map-note">
          <p className="gd-gdet-map-note-title">Weather now</p>
          <p className="gd-gdet-map-note-text">
            {weather.current.temperature_2m != null
              ? `${weather.current.temperature_2m}°C`
              : '—'}
            {weather.label ? ` · ${weather.label}` : ''}
            {weather.current.wind_speed_10m != null
              ? ` · ${weather.current.wind_speed_10m} km/h wind`
              : ''}
          </p>
          {weather.suggestion ? (
            <p className="gd-gdet-map-note-sub">{weather.suggestion}</p>
          ) : null}
        </div>
      ) : null}
      {guide.meetingPointDefault ? (
        <div className="gd-gdet-map-note">
          <p className="gd-gdet-map-kicker">Meeting point</p>
          <p className="gd-gdet-map-meet">
            <MapPin className="h-3.5 w-3.5" />
            <span>{guide.meetingPointDefault}</span>
          </p>
        </div>
      ) : null}
    </div>
  )
}

export default function GuideDetailRail({ guide, weather, showMap = true }) {
  if (!guide) return null

  return (
    <aside className="gd-gdet-rail">
      {showMap ? <GuideMapCard guide={guide} weather={weather} /> : null}

      {guide.cancellationPolicy ? (
        <PolicyDisplay policy={guide.cancellationPolicy} />
      ) : null}
    </aside>
  )
}

export function GuideSimilarCard({ guide }) {
  if (!guide) return null
  const to = `/guides/${guide.id || guide.slug}`
  const rating = Number(guide.rating) || 0
  return (
    <Link to={to} className="gd-gdet-sim">
      <div className="gd-gdet-sim-photo">
        <AvatarImage
          src={guide.image}
          name={guide.name}
          className="gd-gdet-sim-img"
        />
      </div>

      <div className="gd-gdet-sim-copy">
        <p className="gd-gdet-sim-name">{guide.name}</p>
        <p className="gd-gdet-sim-title">{guide.title || guide.specialization}</p>
        <div className="gd-gdet-sim-meta">
          {rating > 0 ? (
            <span className="gd-gdet-sim-rate">
              <Star className="h-3.5 w-3.5" />
              {rating.toFixed(1)}
            </span>
          ) : null}
          {guide.specialization ? (
            <span className="gd-gdet-sim-chip">{guide.specialization}</span>
          ) : null}
          <span className="gd-gdet-sim-price">
            {Number(guide.dailyRate) > 0
              ? `NPR ${Number(guide.dailyRate).toLocaleString()} / day`
              : 'Rate not listed'}
          </span>
        </div>
      </div>
    </Link>
  )
}
