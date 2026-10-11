import { Search, MapPin, CalendarDays, Users, BedDouble } from 'lucide-react'
import { heroHotels } from '../../assets/heroes'
import HeroImage from '../ui/HeroImage'
import Container from '../ui/Container'
import Button from '../ui/Button'
import NumericPresetField from '../ui/NumericPresetField'

const GUEST_PRESETS = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
]

const ROOM_PRESETS = [
  { value: '1', label: '1' },
  { value: '2', label: '2' },
]

function parseGuestsRooms(value) {
  const [g, r] = String(value || '2-1').split('-')
  return {
    guestCount: String(Number(g) || 2),
    roomCount: String(Number(r) || 1),
  }
}

export default function HotelsHero({
  destination,
  checkIn,
  checkOut,
  guests,
  onChange,
  onSearch,
}) {
  const { guestCount, roomCount } = parseGuestsRooms(guests)

  const updatePair = (nextGuests, nextRooms) => {
    onChange('guests', `${nextGuests}-${nextRooms}`)
  }

  return (
    <section className="relative overflow-hidden">
      <div className="relative min-h-[320px] sm:min-h-[380px]">
        <HeroImage
          src={heroHotels}
          alt="Hotels in Nepal"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-[#0f1a28]/50" />

        <Container
          wide
          className="relative flex min-h-[320px] flex-col justify-center py-gd-10 sm:min-h-[380px] sm:py-gd-12"
        >
          <p className="gd-caption font-bold uppercase tracking-[0.14em] text-brand">
            Find your perfect stay
          </p>
          <h1 className="gd-h1 mt-gd-2 text-white">Hotels in Nepal</h1>
          <p className="gd-body-sm mt-gd-3 max-w-xl text-white/85">
            Comfortable stays in the best locations. Handpicked hotels for an
            unforgettable experience.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              onSearch()
            }}
            className="mt-gd-6 grid w-full max-w-6xl gap-gd-2 rounded-gd-xl bg-panel p-gd-3 shadow-gd-card sm:grid-cols-2 lg:grid-cols-[1.15fr_0.95fr_0.95fr_0.95fr_0.95fr_auto]"
          >
            <label className="flex min-h-12 items-center gap-2 rounded-gd-lg bg-surface px-3">
              <MapPin className="h-4 w-4 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wide text-muted">
                  Destination
                </span>
                <input
                  type="text"
                  value={destination}
                  onChange={(e) => onChange('destination', e.target.value)}
                  placeholder="Where are you going?"
                  className="w-full border-0 bg-transparent text-[13px] outline-none"
                />
              </div>
            </label>

            <label className="flex min-h-12 items-center gap-2 rounded-gd-lg bg-surface px-3">
              <CalendarDays className="h-4 w-4 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wide text-muted">
                  Check-in
                </span>
                <input
                  type="date"
                  value={checkIn}
                  onChange={(e) => onChange('checkIn', e.target.value)}
                  className="w-full border-0 bg-transparent text-[13px] outline-none"
                />
              </div>
            </label>

            <label className="flex min-h-12 items-center gap-2 rounded-gd-lg bg-surface px-3">
              <CalendarDays className="h-4 w-4 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-bold uppercase tracking-wide text-muted">
                  Check-out
                </span>
                <input
                  type="date"
                  value={checkOut}
                  onChange={(e) => onChange('checkOut', e.target.value)}
                  className="w-full border-0 bg-transparent text-[13px] outline-none"
                />
              </div>
            </label>

            <div className="flex min-h-12 items-center gap-2 rounded-gd-lg bg-surface px-3 py-2">
              <Users className="h-4 w-4 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <NumericPresetField
                  label="Guests"
                  aria-label="Guests"
                  value={guestCount}
                  onChange={(e) => updatePair(e.target.value, roomCount)}
                  presets={GUEST_PRESETS}
                  min={1}
                  max={20}
                  chipClassName="gd-num-chip"
                />
              </div>
            </div>

            <div className="flex min-h-12 items-center gap-2 rounded-gd-lg bg-surface px-3 py-2">
              <BedDouble className="h-4 w-4 shrink-0 text-brand" />
              <div className="min-w-0 flex-1">
                <NumericPresetField
                  label="Rooms"
                  aria-label="Rooms"
                  value={roomCount}
                  onChange={(e) => updatePair(guestCount, e.target.value)}
                  presets={ROOM_PRESETS}
                  min={1}
                  max={10}
                  chipClassName="gd-num-chip"
                />
              </div>
            </div>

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
