import { Search, MapPin, LayoutGrid, Signal } from 'lucide-react'
import { heroActivities } from '../../assets/heroes'
import HeroImage from '../ui/HeroImage'
import Container from '../ui/Container'
import Button from '../ui/Button'
import Select from '../ui/Select'

export default function ActivitiesHero({
  query,
  destination,
  category,
  difficulty,
  destinations = [],
  categories = [],
  difficulties = [],
  onChange,
  onSearch,
}) {
  return (
    <section className="relative overflow-hidden">
      <div className="relative min-h-[320px] sm:min-h-[380px]">
        <HeroImage
          src={heroActivities}
          alt="Activities in Nepal"
          className="absolute inset-0 h-full w-full object-cover object-[center_45%]"
        />
        <div className="absolute inset-0 bg-[#0f1a28]/50" />

        <Container
          wide
          className="relative flex min-h-[320px] flex-col justify-center py-gd-10 sm:min-h-[380px] sm:py-gd-12"
        >
          <p className="gd-caption font-bold uppercase tracking-[0.14em] text-brand">
            Experience Nepal your way
          </p>
          <h1 className="gd-h1 mt-gd-2 max-w-2xl text-white">
            Exciting Activities for Every Kind of Traveler
          </h1>
          <p className="gd-body-sm mt-gd-3 max-w-xl text-white/85">
            From thrilling adventures to peaceful cultural experiences, find the
            perfect activities to make your trip unforgettable.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              onSearch()
            }}
            className="mt-gd-6 grid w-full max-w-5xl gap-gd-2 rounded-gd-xl bg-white p-gd-3 shadow-gd-card sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]"
          >
            <label className="flex min-h-12 items-center gap-2 rounded-gd-lg bg-surface px-3">
              <Search className="h-4 w-4 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wide text-muted">
                  Search Activities
                </span>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => onChange('query', e.target.value)}
                  placeholder="What are you looking for?"
                  className="w-full border-0 bg-transparent text-[13px] outline-none"
                />
              </div>
            </label>

            <label className="flex min-h-12 items-center gap-2 rounded-gd-lg bg-surface px-3">
              <MapPin className="h-4 w-4 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wide text-muted">
                  Destination
                </span>
                <Select
                  value={destination}
                  onChange={(e) => onChange('destination', e.target.value)}
                  className="gd-select-ghost w-full"
                >
                  <option value="">All Destinations</option>
                  {destinations.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              </div>
            </label>

            <label className="flex min-h-12 items-center gap-2 rounded-gd-lg bg-surface px-3">
              <LayoutGrid className="h-4 w-4 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wide text-muted">
                  Activity Type
                </span>
                <Select
                  value={category}
                  onChange={(e) => onChange('category', e.target.value)}
                  className="gd-select-ghost w-full"
                >
                  <option value="">All Types</option>
                  {categories.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
            </label>

            <label className="flex min-h-12 items-center gap-2 rounded-gd-lg bg-surface px-3">
              <Signal className="h-4 w-4 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wide text-muted">
                  Difficulty Level
                </span>
                <Select
                  value={difficulty}
                  onChange={(e) => onChange('difficulty', e.target.value)}
                  className="gd-select-ghost w-full"
                >
                  <option value="">All Levels</option>
                  {difficulties.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </Select>
              </div>
            </label>

            <Button type="submit" className="h-12 px-5 lg:self-stretch">
              <Search className="h-4 w-4" />
              Search
            </Button>
          </form>
        </Container>
      </div>
    </section>
  )
}
