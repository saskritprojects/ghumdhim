import { Search } from 'lucide-react'
import { heroPackages } from '../../assets/heroes'
import HeroImage from '../ui/HeroImage'
import NumericPresetField from '../ui/NumericPresetField'

const DURATION_PRESETS = [
  { value: '1-3', label: '1–3' },
  { value: '4-7', label: '4–7' },
  { value: '8-14', label: '8–14' },
  { value: '15+', label: '15+', min: 15, openEnded: true },
]

const TRAVELER_PRESETS = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
]

function isDurationBucket(value) {
  return ['1-3', '4-7', '8-14', '15+'].includes(String(value))
}

export default function PackagesHero({
  destination,
  duration,
  travelers,
  onChange,
  onSearch,
}) {
  const durationIsCustom =
    duration && !isDurationBucket(duration) && duration !== '15+'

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
          <label className="gd-pkg-search-field">
            <span>Destination</span>
            <input
              type="text"
              value={destination}
              onChange={(e) => onChange('destination', e.target.value)}
              placeholder="Where next?"
            />
          </label>

          <div className="gd-pkg-search-field">
            <span>Duration</span>
            <NumericPresetField
              aria-label="Duration days"
              value={
                durationIsCustom
                  ? duration
                  : duration === '15+'
                    ? '15'
                    : duration
              }
              onChange={(e) => {
                const next = e.target.value
                // Preserve bucket labels for closed ranges; open-ended/custom → exact days
                if (['1-3', '4-7', '8-14'].includes(next)) {
                  onChange('duration', next)
                  return
                }
                onChange('duration', next)
              }}
              presets={DURATION_PRESETS}
              allowEmpty
              emptyLabel="Any"
              min={1}
              max={60}
              unit="days"
              chipClassName="gd-num-chip"
            />
          </div>

          <div className="gd-pkg-search-field">
            <span>Travelers</span>
            <NumericPresetField
              aria-label="Travelers"
              value={travelers}
              onChange={(e) => onChange('travelers', e.target.value)}
              presets={TRAVELER_PRESETS}
              min={1}
              max={40}
              unit="pax"
              chipClassName="gd-num-chip"
            />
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
