import { Search } from 'lucide-react'
import { heroDestinations } from '../../assets/heroes'
import HeroImage from '../ui/HeroImage'
import Container from '../ui/Container'
import Button from '../ui/Button'
import Select from '../ui/Select'

export default function DestinationsHero({
  query,
  region,
  regions,
  onQueryChange,
  onRegionChange,
  onSearch,
}) {
  return (
    <section className="relative overflow-hidden">
      <div className="relative min-h-[280px] sm:min-h-[320px]">
        <HeroImage
          src={heroDestinations}
          alt="Explore destinations in Nepal"
          className="absolute inset-0 h-full w-full object-cover object-[center_40%]"
        />
        <div className="absolute inset-0 bg-[#0f1a28]/45" />

        <Container wide className="relative flex min-h-[280px] flex-col justify-center py-gd-10 sm:min-h-[320px] sm:py-gd-12">
          <p className="gd-caption font-bold uppercase tracking-[0.14em] text-brand">
            Discover the beauty of Nepal
          </p>
          <h1 className="gd-h1 mt-gd-2 text-white">Explore Destinations</h1>
          <p className="gd-body-sm mt-gd-3 max-w-xl text-white/85">
            Find mountains, heritage cities, wildlife parks and hidden gems —
            then plan your perfect Nepal adventure.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              onSearch()
            }}
            className="mt-gd-6 flex w-full max-w-3xl flex-col gap-gd-2 rounded-gd-xl bg-white p-2 shadow-gd-card sm:flex-row sm:items-center"
          >
            <label className="relative flex min-h-11 flex-1 items-center gap-2 px-3">
              <Search className="h-4 w-4 shrink-0 text-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Search destinations, places, activities..."
                className="w-full border-0 bg-transparent text-[14px] outline-none placeholder:text-muted/80"
              />
            </label>

            <span className="hidden h-8 w-px bg-line sm:block" />

            <label className="relative flex min-h-11 items-center px-3 sm:min-w-[160px]">
              <Select
                value={region}
                onChange={(e) => onRegionChange(e.target.value)}
                className="gd-select-ghost w-full"
              >
                <option value="">All Regions</option>
                {regions.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </label>

            <Button type="submit" className="h-11 px-6 sm:self-stretch">
              Search
            </Button>
          </form>
        </Container>
      </div>
    </section>
  )
}
