import {
  BadgePercent,
  Headset,
  SlidersHorizontal,
  ShieldCheck,
} from 'lucide-react'
import Container from '../ui/Container'

const perks = [
  { icon: BadgePercent, label: 'Best Price Guarantee' },
  { icon: Headset, label: 'Local Expert Support' },
  { icon: SlidersHorizontal, label: 'Customizable Trips' },
  { icon: ShieldCheck, label: 'Secure Booking' },
]

export default function PackagePerksBar() {
  return (
    <section className="border-b border-line bg-white py-gd-5">
      <Container wide>
        <div className="grid grid-cols-2 gap-gd-4 lg:grid-cols-4">
          {perks.map(({ icon: Icon, label }) => (
            <div
              key={label}
              className="flex items-center justify-center gap-2 text-center sm:justify-start sm:text-left"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                <Icon className="h-4 w-4" />
              </span>
              <span className="gd-body-sm font-semibold text-ink">{label}</span>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}
