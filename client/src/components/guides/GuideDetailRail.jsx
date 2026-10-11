import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, Star } from 'lucide-react'
import PolicyDisplay from '../bookings/PolicyDisplay'
import TripMap from '../maps/TripMap'

/**
 * Sticky rail for guide detail — map + policy only.
 */
export default function GuideDetailRail({ guide, weather }) {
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
    <aside className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-2xl border border-line bg-white">
        <div
          className="relative h-52 w-full bg-[#e8ebe6]"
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
              className={`h-full w-full ${mapActive ? 'pointer-events-auto' : 'pointer-events-none'}`}
            />
          ) : (
            <iframe
              title={`${guide.name} map`}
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
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold text-ink ring-1 ring-black/5">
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
              {weather.current.wind_speed_10m != null
                ? ` · ${weather.current.wind_speed_10m} km/h wind`
                : ''}
            </p>
          </div>
        ) : null}
        {guide.meetingPointDefault ? (
          <div className="border-t border-line px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted">
              Meeting point
            </p>
            <p className="mt-1 flex items-start gap-1.5 text-[13px] text-ink">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
              <span>{guide.meetingPointDefault}</span>
            </p>
          </div>
        ) : null}
      </div>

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
    <Link
      to={to}
      className="group flex min-w-0 items-center gap-3.5 rounded-2xl border border-line bg-white p-3.5 transition hover:border-brand/45 hover:bg-[#fafaf8]"
    >
      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-[#e8ebe6] ring-2 ring-brand-soft">
        {guide.image ? (
          <img
            src={guide.image}
            alt={guide.name}
            className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-[18px] font-bold text-muted">
            {String(guide.name || '?').charAt(0)}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold text-ink transition group-hover:text-brand">
          {guide.name}
        </p>
        <p className="mt-0.5 truncate text-[12px] text-muted">
          {guide.title || guide.specialization}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          {rating > 0 ? (
            <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-ink">
              <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#f5a623]" />
              {rating.toFixed(1)}
            </span>
          ) : null}
          {guide.specialization ? (
            <span className="rounded-full bg-[#f3f8f1] px-2 py-0.5 text-[10px] font-semibold text-brand-dark">
              {guide.specialization}
            </span>
          ) : null}
          <span className="text-[12px] font-bold text-ink">
            NPR {Number(guide.dailyRate || 0).toLocaleString()}
            <span className="font-medium text-muted"> / day</span>
          </span>
        </div>
      </div>
    </Link>
  )
}
