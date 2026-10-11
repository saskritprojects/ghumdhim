import { Link } from 'react-router-dom'
import {
  BadgePercent,
  CalendarCheck,
  ShieldCheck,
  Headset,
  ArrowRight,
} from 'lucide-react'

const perks = [
  {
    icon: BadgePercent,
    title: 'Best Price Guarantee',
    text: 'Competitive rates on verified stays.',
  },
  {
    icon: CalendarCheck,
    title: 'Free Cancellation',
    text: 'Flexible options on many hotels.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure Booking',
    text: 'Your booking details stay protected.',
  },
  {
    icon: Headset,
    title: '24/7 Support',
    text: 'Help whenever you need it.',
  },
]

export default function HotelSidePanel({ popularDestinations = [] }) {
  return (
    <aside className="space-y-gd-4">
      <div className="rounded-gd-xl border border-line bg-white p-gd-5">
        <h3 className="gd-h4 text-ink">Why book with us</h3>
        <div className="mt-gd-4 space-y-gd-4">
          {perks.map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-gd-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                <Icon className="h-4 w-4" />
              </span>
              <div>
                <p className="gd-body-sm font-bold text-ink">{title}</p>
                <p className="gd-caption text-muted">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-gd-xl border border-line bg-white p-gd-5">
        <h3 className="gd-h4 text-ink">Popular Destinations</h3>
        <div className="mt-gd-4 space-y-gd-3">
          {popularDestinations.slice(0, 4).map((place) => (
            <Link
              key={place.name}
              to={`/hotels?destination=${encodeURIComponent(place.name)}`}
              className="flex items-center gap-gd-3 rounded-gd-lg p-1.5 transition hover:bg-surface"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-[12px] font-bold text-brand">
                {place.name.slice(0, 1)}
              </span>
              <div className="min-w-0">
                <p className="gd-body-sm font-semibold text-ink">{place.name}</p>
                <p className="gd-caption text-muted">
                  {place.count} hotel{place.count === 1 ? '' : 's'}
                </p>
              </div>
            </Link>
          ))}
        </div>
        <Link
          to="/destinations"
          className="gd-body-sm mt-gd-4 inline-flex items-center gap-1 font-semibold text-brand"
        >
          View All Destinations
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </aside>
  )
}
