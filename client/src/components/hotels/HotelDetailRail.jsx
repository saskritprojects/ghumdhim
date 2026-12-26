import { useEffect, useState } from 'react'
import { Check, MapPin, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import PolicyDisplay from '../bookings/PolicyDisplay'
import TripMap from '../maps/TripMap'
import OfferPrice, { OfferRibbon } from './OfferPrice'

/**
 * Sticky rail: map + policy only.
 */
export default function HotelDetailRail({ hotel, weather }) {
  const [mapActive, setMapActive] = useState(false)

  useEffect(() => {
    setMapActive(false)
  }, [hotel?._id])

  useEffect(() => {
    if (!mapActive) return undefined
    const onScroll = () => setMapActive(false)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [mapActive])

  const hasCoords =
    Number.isFinite(Number(hotel?.latitude)) &&
    Number.isFinite(Number(hotel?.longitude))

  const mapQuery = encodeURIComponent(
    hotel?.location || `${hotel?.name}, ${hotel?.destination || 'Nepal'}`
  )
  const mapSrc = hasCoords
    ? `https://maps.google.com/maps?q=${hotel.latitude},${hotel.longitude}&z=14&output=embed`
    : `https://maps.google.com/maps?q=${mapQuery}&z=13&output=embed`

  return (
    <aside className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-2xl border border-line bg-panel">
        <div
          className="relative h-52 w-full bg-surface"
          onMouseLeave={() => setMapActive(false)}
        >
          {hasCoords ? (
            <TripMap
              markers={[
                {
                  id: hotel._id,
                  lat: hotel.latitude,
                  lng: hotel.longitude,
                  label: hotel.name,
                },
              ]}
              zoom={13}
              className={`h-full w-full ${mapActive ? 'pointer-events-auto' : 'pointer-events-none'}`}
            />
          ) : (
            <iframe
              title={`${hotel.name} map`}
              src={mapSrc}
              className={`h-full w-full border-0 ${mapActive ? 'pointer-events-auto' : 'pointer-events-none'}`}
              loading="lazy"
              tabIndex={mapActive ? 0 : -1}
              referrerPolicy="no-referrer-when-downgrade"
            />
          )}
          {!mapActive ? (
            <button
              type="button"
              onClick={() => setMapActive(true)}
              className="absolute inset-0 flex items-end justify-center bg-[#0f1a28]/20 px-3 pb-3"
              aria-label="Click to interact with map"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-panel px-3 py-1.5 text-[12px] font-semibold text-ink ring-1 ring-black/5">
                <MapPin className="h-3.5 w-3.5 text-brand" />
                Click to explore map
              </span>
            </button>
          ) : null}
        </div>
        {weather?.current ? (
          <div className="border-t border-line px-4 py-3">
            <p className="text-[12px] font-semibold text-ink">Weather now</p>
            <p className="mt-0.5 text-[12px] text-muted">
              {weather.current.temperature_2m != null
                ? `${weather.current.temperature_2m}°C`
                : '—'}
              {weather.label ? ` · ${weather.label}` : ''}
              {weather.current.wind_speed_10m != null
                ? ` · ${weather.current.wind_speed_10m} km/h wind`
                : ''}
            </p>
            {weather.suggestion ? (
              <p className="mt-1 text-[11px] leading-snug text-muted">
                {weather.suggestion}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      {hotel.cancellationPolicy &&
      Object.keys(hotel.cancellationPolicy).length > 0 ? (
        <PolicyDisplay policy={hotel.cancellationPolicy} />
      ) : null}
    </aside>
  )
}

export function HotelSimilarCard({ hotel }) {
  if (!hotel) return null
  const to = `/hotels/${hotel.id || hotel.slug}`
  const rating = Number(hotel.rating) || 0
  return (
    <Link
      to={to}
      className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-panel transition hover:border-brand/40"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-surface">
        {hotel.image ? (
          <img
            src={hotel.image}
            alt={hotel.name}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : null}
        {hotel.hasActiveOffer ? (
          <OfferRibbon
            discountPercentage={hotel.discountPercentage}
            className="is-sm"
          />
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        <p className="truncate text-[14px] font-semibold text-ink">
          {hotel.name}
        </p>
        <p className="mt-0.5 truncate text-[12px] text-muted">
          {hotel.location || hotel.destination}
        </p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          {rating > 0 ? (
            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-ink">
              <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#f5a623]" />
              {rating.toFixed(1)}
            </span>
          ) : (
            <span className="text-[12px] text-muted">Unrated</span>
          )}
          <OfferPrice
            className="text-[12px]"
            originalPrice={hotel.originalPrice || hotel.pricePerNight}
            effectivePrice={hotel.effectivePrice || hotel.pricePerNight}
            discountPercentage={hotel.discountPercentage}
            hasActiveOffer={hotel.hasActiveOffer}
            suffix=""
            showBadge={Boolean(hotel.hasActiveOffer)}
          />
        </div>
      </div>
    </Link>
  )
}

export function AmenityList({ amenities = [] }) {
  if (!amenities.length) return null
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {amenities.map((name) => (
        <li
          key={name}
          className="flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2.5 text-[13px] text-ink"
        >
          <Check className="h-4 w-4 shrink-0 text-brand" />
          <span className="min-w-0 truncate font-medium">{name}</span>
        </li>
      ))}
    </ul>
  )
}
