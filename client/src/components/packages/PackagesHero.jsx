import { useEffect, useState } from 'react'
import { Clock3, MapPin, Search, Users } from 'lucide-react'
import { heroPackages } from '../../assets/heroes'
import HeroImage from '../ui/HeroImage'

const DURATION_PRESETS = [
  { value: '', label: 'Any' },
  { value: '1-3', label: '1–3' },
  { value: '4-7', label: '4–7' },
  { value: '8-14', label: '8–14' },
  { value: '15+', label: '15+' },
]

const TRAVELER_PRESETS = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
]

function isDurationBucket(value) {
  return ['1-3', '4-7', '8-14', '15+'].includes(String(value))
}

function clampInt(raw, min, max) {
  const n = Number(raw)
  if (!Number.isFinite(n)) return null
  return Math.min(max, Math.max(min, Math.round(n)))
}

export default function PackagesHero({
  destination,
  duration,
  travelers,
  onChange,
  onSearch,
}) {
  const durationIsCustom = Boolean(duration) && !isDurationBucket(duration)
  const travelersAreCustom = travelers !== '1' && travelers !== '2'
  const [durationCustomOpen, setDurationCustomOpen] = useState(durationIsCustom)
  const [travelersCustomOpen, setTravelersCustomOpen] = useState(travelersAreCustom)
  const [durationDraft, setDurationDraft] = useState(durationIsCustom ? String(duration) : '')
  const [travelersDraft, setTravelersDraft] = useState(
    travelersAreCustom ? String(travelers) : '3'
  )

  useEffect(() => {
    if (durationIsCustom) {
      setDurationCustomOpen(true)
      setDurationDraft(String(duration))
    } else {
      setDurationCustomOpen(false)
      setDurationDraft('')
    }
  }, [duration, durationIsCustom])

  useEffect(() => {
    if (travelersAreCustom) {
      setTravelersCustomOpen(true)
      setTravelersDraft(String(travelers))
    } else {
      setTravelersCustomOpen(false)
    }
  }, [travelers, travelersAreCustom])

  const openDurationCustom = () => {
    const next = clampInt(duration, 1, 60) ?? 3
    setDurationCustomOpen(true)
    setDurationDraft(String(next))
    onChange('duration', String(next))
  }

  const openTravelersCustom = () => {
    const next = clampInt(travelers, 1, 40) ?? 3
    const custom = next === 1 || next === 2 ? 3 : next
    setTravelersCustomOpen(true)
    setTravelersDraft(String(custom))
    onChange('travelers', String(custom))
  }

  const commitDuration = (raw) => {
    const next = clampInt(raw, 1, 60)
    if (next == null) {
      setDurationDraft('3')
      onChange('duration', '3')
      return
    }
    setDurationDraft(String(next))
    onChange('duration', String(next))
  }

  const commitTravelers = (raw) => {
    const next = clampInt(raw, 1, 40)
    if (next == null) {
      setTravelersDraft('3')
      onChange('travelers', '3')
      return
    }
    setTravelersDraft(String(next))
    onChange('travelers', String(next))
  }

  return (
    <section className="gd-pkg-hero">
      <div className="gd-pkg-hero-copy">
        <p className="gd-pkg-hero-kicker">GhumDhim · Packages</p>
        <h1 className="gd-pkg-hero-brand">GhumDhim Packages</h1>
        <p className="gd-pkg-hero-lead">
          Ready-made itineraries across Nepal — short escapes, Himalayan
          treks, and slow cultural journeys, built for how you travel.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSearch()
          }}
          className="gd-pkg-search"
        >
          <label className="gd-pkg-search-dest">
            <span>Destination</span>
            <div className="gd-pkg-search-field">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <input
                type="text"
                value={destination}
                onChange={(e) => onChange('destination', e.target.value)}
                placeholder="Where next?"
              />
            </div>
          </label>

          <div className="gd-pkg-search-grid">
            <div className="gd-pkg-search-block">
              <span>
                <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                Duration
              </span>
              <div className="gd-pkg-chips" role="group" aria-label="Duration days">
                {DURATION_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className={`gd-pkg-chip ${
                      !durationCustomOpen && duration === preset.value ? 'is-on' : ''
                    }`.trim()}
                    onClick={() => {
                      setDurationCustomOpen(false)
                      onChange('duration', preset.value)
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`gd-pkg-chip ${durationCustomOpen ? 'is-on' : ''}`.trim()}
                  onClick={openDurationCustom}
                  aria-label="Custom duration"
                >
                  +
                </button>
              </div>
              {durationCustomOpen ? (
                <label className="gd-pkg-search-custom">
                  <span className="sr-only">Custom duration days</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={60}
                    value={durationDraft}
                    onChange={(e) => {
                      setDurationDraft(e.target.value)
                      const next = clampInt(e.target.value, 1, 60)
                      if (next != null) onChange('duration', String(next))
                    }}
                    onBlur={() => commitDuration(durationDraft)}
                    aria-label="Custom duration days"
                  />
                  <em>days</em>
                </label>
              ) : null}
            </div>

            <div className="gd-pkg-search-block">
              <span>
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Travelers
              </span>
              <div className="gd-pkg-chips" role="group" aria-label="Travelers">
                {TRAVELER_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    className={`gd-pkg-chip ${
                      !travelersCustomOpen && travelers === preset.value ? 'is-on' : ''
                    }`.trim()}
                    onClick={() => {
                      setTravelersCustomOpen(false)
                      onChange('travelers', preset.value)
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  className={`gd-pkg-chip ${travelersCustomOpen ? 'is-on' : ''}`.trim()}
                  onClick={openTravelersCustom}
                  aria-label="Custom travelers"
                >
                  +
                </button>
              </div>
              {travelersCustomOpen ? (
                <label className="gd-pkg-search-custom">
                  <span className="sr-only">Custom travelers</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={40}
                    value={travelersDraft}
                    onChange={(e) => {
                      setTravelersDraft(e.target.value)
                      const next = clampInt(e.target.value, 1, 40)
                      if (next != null) onChange('travelers', String(next))
                    }}
                    onBlur={() => commitTravelers(travelersDraft)}
                    aria-label="Custom travelers"
                  />
                  <em>pax</em>
                </label>
              ) : null}
            </div>
          </div>

          <button type="submit" className="gd-pkg-search-go">
            <Search className="h-4 w-4" aria-hidden="true" />
            Find trips
          </button>
        </form>
      </div>

      <div className="gd-pkg-hero-media" aria-hidden="true">
        <HeroImage src={heroPackages} alt="" />
      </div>
    </section>
  )
}
