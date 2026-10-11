import {
  Mountain,
  Trees,
  Landmark,
  HeartPulse,
  Waves,
  PawPrint,
  UtensilsCrossed,
  Camera,
  Users,
} from 'lucide-react'
import Container from '../ui/Container'

const CATEGORY_META = [
  { name: 'Adventure', icon: Mountain },
  { name: 'Outdoor', icon: Trees },
  { name: 'Culture', icon: Landmark },
  { name: 'Wellness', icon: HeartPulse },
  { name: 'Water Activities', icon: Waves },
  { name: 'Wildlife', icon: PawPrint },
  { name: 'Food & Drink', icon: UtensilsCrossed },
  { name: 'Photography', icon: Camera },
  { name: 'Family Friendly', icon: Users },
]

export default function ActivityCategories({ selected, onSelect }) {
  return (
    <section className="border-b border-line bg-white py-gd-8 sm:py-gd-10">
      <Container wide>
        <div className="mb-gd-5 flex items-end justify-between gap-gd-4">
          <h2 className="gd-h3 text-ink">Browse by Categories</h2>
          <button
            type="button"
            onClick={() => onSelect('')}
            className="gd-body-sm shrink-0 font-semibold text-brand"
          >
            View All Categories
          </button>
        </div>

        <div className="flex gap-gd-3 overflow-x-auto pb-1">
          {CATEGORY_META.map(({ name, icon: Icon }) => {
            const active = selected === name
            return (
              <button
                key={name}
                type="button"
                onClick={() => onSelect(active ? '' : name)}
                className={`flex min-w-[108px] flex-col items-center gap-2 rounded-gd-xl border px-gd-4 py-gd-4 transition ${
                  active
                    ? 'border-brand bg-brand-soft text-brand'
                    : 'border-line bg-white text-muted hover:border-brand/40 hover:text-brand'
                }`}
              >
                <Icon className={`h-6 w-6 ${active ? 'text-brand' : ''}`} />
                <span className="gd-caption text-center font-semibold text-ink">
                  {name}
                </span>
              </button>
            )
          })}
        </div>
      </Container>
    </section>
  )
}
