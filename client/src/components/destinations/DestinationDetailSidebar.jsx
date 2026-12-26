import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Check,
  CloudSun,
  Clock3,
  Loader2,
  MapPin,
  Navigation,
  Route,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import Button from '../ui/Button'
import {
  estimateTravelTime,
  formatDistanceKm,
  formatDuration,
  weatherCodeLabel,
} from '../../utils/travel'

const TONE = {
  best: 'bg-success-soft text-brand',
  good: 'bg-yellow-soft text-pin',
  warm: 'bg-orange-soft text-pin',
  cold: 'bg-blue-soft text-logo-blue',
}

/**
 * Slim rail: map + weather/travel + plan.
 * Map uses click-to-interact so page scroll is not trapped by the iframe.
 */
export default function DestinationDetailSidebar({
  place,
  weather,
  userLocation = '',
  userLat = null,
  userLng = null,
  onCreateItinerary,
  creating = false,
}) {
  const [mapActive, setMapActive] = useState(false)
  const [travel, setTravel] = useState(null)
  const [travelLoading, setTravelLoading] = useState(false)
  const [travelError, setTravelError] = useState('')

  useEffect(() => {
    setMapActive(false)
  }, [place?.name, place?.mapQuery])

  useEffect(() => {
    if (!mapActive) return undefined
    const onScroll = () => setMapActive(false)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [mapActive])

  useEffect(() => {
    const toLat = Number(place?.latitude)
    const toLng = Number(place?.longitude)
    const fromLat = Number(userLat)
    const fromLng = Number(userLng)

    if (
      ![toLat, toLng, fromLat, fromLng].every(Number.isFinite)
    ) {
      setTravel(null)
      setTravelError('')
      setTravelLoading(false)
      return undefined
    }

    let cancelled = false
    async function load() {
      setTravelLoading(true)
      setTravelError('')
      try {
        const result = await estimateTravelTime({
          fromLat,
          fromLng,
          toLat,
          toLng,
        })
        if (!cancelled) setTravel(result)
      } catch (err) {
        if (!cancelled) {
          setTravel(null)
          setTravelError(err.message || 'Could not estimate travel time')
        }
      } finally {
        if (!cancelled) setTravelLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [place?.latitude, place?.longitude, userLat, userLng])

  const mapSrc = `https://maps.google.com/maps?q=${encodeURIComponent(
    place.mapQuery || place.name
  )}&t=&z=12&ie=UTF8&iwloc=&output=embed`

  const fromLabel = String(userLocation || '').trim()
  const temp = weather?.current?.temperature_2m
  const wind = weather?.current?.wind_speed_10m
  const weatherLabel = weather?.label || weatherCodeLabel(weather?.current?.weather_code)
  const humidity = weather?.current?.relative_humidity_2m
  const feelsLike = weather?.current?.apparent_temperature
  const hasUserCoords =
    Number.isFinite(Number(userLat)) && Number.isFinite(Number(userLng))
  const hasPlaceCoords =
    Number.isFinite(Number(place?.latitude)) &&
    Number.isFinite(Number(place?.longitude))

  return (
    <aside className="flex flex-col gap-4">
      <div className="overflow-hidden rounded-2xl border border-line bg-panel shadow-[0_1px_0_rgba(15,26,40,0.04)]">
        <div
          className="relative h-52 w-full bg-surface"
          onMouseLeave={() => setMapActive(false)}
        >
          <iframe
            title={`${place.name} map`}
            src={mapSrc}
            className={`h-full w-full border-0 ${mapActive ? 'pointer-events-auto' : 'pointer-events-none'}`}
            loading="lazy"
            tabIndex={mapActive ? 0 : -1}
            referrerPolicy="no-referrer-when-downgrade"
          />
          {!mapActive ? (
            <button
              type="button"
              onClick={() => setMapActive(true)}
              className="absolute inset-0 flex items-end justify-center bg-[#0f1a28]/25 px-3 pb-3"
              aria-label="Click to interact with map"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-panel/95 px-3 py-1.5 text-[12px] font-semibold text-ink shadow-sm ring-1 ring-black/5">
                <MapPin className="h-3.5 w-3.5 text-brand" />
                Click to explore map
              </span>
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 divide-x divide-line border-t border-line">
          <div className="px-4 py-3.5">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
              <CloudSun className="h-3.5 w-3.5 text-brand" />
              Weather now
            </p>
            {weather?.current ? (
              <>
                <p className="mt-1.5 text-[1.35rem] font-bold tracking-tight text-ink">
                  {temp != null ? `${temp}°C` : '—'}
                </p>
                <p className="mt-0.5 text-[12px] font-medium text-ink">
                  {weatherLabel}
                </p>
                {feelsLike != null ? (
                  <p className="mt-1 text-[11px] text-muted">
                    Feels like {feelsLike}°C
                  </p>
                ) : null}
                {humidity != null ? (
                  <p className="mt-0.5 text-[11px] text-muted">
                    Humidity {humidity}%
                  </p>
                ) : null}
                {wind != null ? (
                  <p className="mt-0.5 text-[11px] text-muted">
                    Wind {wind} km/h
                  </p>
                ) : null}
                {weather.suggestion ? (
                  <p className="mt-2 text-[11px] leading-snug text-muted">
                    {weather.suggestion}
                  </p>
                ) : null}
              </>
            ) : hasPlaceCoords ? (
              <p className="mt-2 text-[12px] text-muted">Loading weather…</p>
            ) : (
              <p className="mt-2 text-[12px] text-muted">
                Weather unavailable for this place
              </p>
            )}
          </div>

          <div className="px-4 py-3.5">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-muted">
              <Navigation className="h-3.5 w-3.5 text-brand" />
              Travel time
            </p>
            {travelLoading ? (
              <p className="mt-2 inline-flex items-center gap-1.5 text-[12px] text-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Calculating…
              </p>
            ) : travel ? (
              <>
                {travel.durationSeconds != null ? (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-[1.35rem] font-bold tracking-tight text-ink">
                    <Clock3 className="h-5 w-5 text-brand" />
                    {formatDuration(travel.durationSeconds)}
                  </p>
                ) : null}
                {travel.distanceMeters != null ? (
                  <p className="mt-0.5 text-[12px] font-medium text-ink">
                    {formatDistanceKm(travel.distanceMeters)}
                    {travel.source === 'osrm' ? ' by road' : ' straight-line'}
                  </p>
                ) : null}
                <p className="mt-1 text-[11px] text-muted">
                  {travel.source === 'osrm'
                    ? 'Estimated driving time from your location'
                    : 'Driving route unavailable'}
                </p>
              </>
            ) : (
              <p className="mt-2 text-[12px] leading-snug text-muted">
                {!hasUserCoords
                  ? 'Turn on location in the header to estimate travel time'
                  : !hasPlaceCoords
                    ? 'Destination coordinates unavailable'
                    : travelError || 'Could not estimate travel time'}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-line bg-panel p-5 shadow-[0_12px_40px_-24px_rgba(26,58,40,0.45)]">
        <div
          className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-[radial-gradient(circle_at_center,rgba(61,138,74,0.18),transparent_70%)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-16 -left-8 h-40 w-40 rounded-full bg-[radial-gradient(circle_at_center,rgba(15,26,40,0.06),transparent_70%)]"
          aria-hidden
        />

        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <Route className="h-4 w-4" />
            </span>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-brand">
              Trip planner
            </p>
          </div>

          {fromLabel ? (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-surface px-3 py-2.5">
              <span className="group/loc relative min-w-0 flex-1">
                <span className="block truncate text-[12px] font-semibold text-ink">
                  {fromLabel}
                </span>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full left-0 z-30 mb-2 max-w-[min(280px,70vw)] rounded-lg bg-[#0f1a28] px-2.5 py-1.5 text-[11px] font-medium leading-snug text-white opacity-0 shadow-lg transition duration-150 group-hover/loc:opacity-100"
                >
                  {fromLabel}
                </span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-brand" aria-hidden />
              <span className="group/dest relative min-w-0 flex-1">
                <span className="block truncate text-right text-[12px] font-semibold text-ink">
                  {place.name}
                </span>
                <span
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full right-0 z-30 mb-2 max-w-[min(280px,70vw)] rounded-lg bg-[#0f1a28] px-2.5 py-1.5 text-right text-[11px] font-medium leading-snug text-white opacity-0 shadow-lg transition duration-150 group-hover/dest:opacity-100"
                >
                  {place.name}
                </span>
              </span>
            </div>
          ) : null}

          <Button
            type="button"
            className="mt-5 w-full"
            disabled={creating}
            onClick={onCreateItinerary}
          >
            {creating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Creating…
              </>
            ) : (
              <>
                Create itinerary
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </Button>

          <Link
            to={`/hotels?destination=${encodeURIComponent(place.name)}`}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-subtle px-3 py-2.5 text-[12px] font-semibold text-ink transition hover:border-brand/30 hover:bg-panel hover:text-brand"
          >
            Browse nearby stays
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </aside>
  )
}

export function SeasonGrid({ seasons }) {
  if (!seasons?.length) return null
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {seasons.map((season) => (
        <div
          key={season.name}
          className={`rounded-xl px-3 py-3 ${TONE[season.tone] || TONE.good}`}
        >
          <p className="text-[13px] font-bold">{season.name}</p>
          <p className="mt-1 text-[11px] opacity-80">{season.months}</p>
          <p className="mt-1 text-[11px] font-semibold">{season.temp}</p>
        </div>
      ))}
    </div>
  )
}

export function WhyVisitList({ items }) {
  if (!items?.length) return null
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2.5 text-[14px] text-ink">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}
