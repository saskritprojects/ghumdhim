import {
  Target,
  Eye,
  BrainCircuit,
  ShieldCheck,
  Wallet,
  MapPinned,
} from 'lucide-react'
import BrandWordmark from '../BrandWordmark'
import Container from '../ui/Container'
import { heroAboutContact } from '../../assets/heroes'
import HeroImage from '../ui/HeroImage'

const values = [
  {
    icon: BrainCircuit,
    title: 'Smart planning',
    text: 'Recommendations matched to your budget, season and travel style.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified partners',
    text: 'Trusted hotels, guides and activities across Nepal.',
  },
  {
    icon: Wallet,
    title: 'Budget clarity',
    text: 'See costs early and keep trips realistic.',
  },
  {
    icon: MapPinned,
    title: 'Local expertise',
    text: 'Built for Nepal — trails, culture and real traveler needs.',
  },
]

const team = [
  { name: 'Project Lead', role: 'Coordination & product' },
  { name: 'Backend Engineer', role: 'API, bookings & data' },
  { name: 'Frontend Engineer', role: 'UI & tourist experience' },
  { name: 'Documentation Lead', role: 'Reports & FYP docs' },
]

export default function ContactAboutSection() {
  return (
    <section id="about" className="scroll-mt-24 border-b border-line bg-white py-gd-10 sm:py-gd-12">
      <Container wide>
        <div className="grid items-center gap-gd-10 lg:grid-cols-2 lg:gap-gd-12">
          <div className="relative overflow-hidden rounded-gd-2xl">
            <HeroImage
              src={heroAboutContact}
              alt="About GhumDhim"
              className="h-[300px] w-full object-cover sm:h-[360px]"
            />
            <div className="absolute inset-0 bg-gradient-to-tr from-[#1a2433]/50 via-transparent to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 rounded-gd-xl bg-white/95 p-gd-4 backdrop-blur">
              <BrandWordmark size="md" />
              <p className="gd-body-sm mt-gd-1 text-muted">
                Plan. Explore. Experience Nepal.
              </p>
            </div>
          </div>

          <div>
            <p className="gd-caption font-bold uppercase tracking-[0.14em] text-brand">
              About GhumDhim
            </p>
            <h2 className="gd-h2 mt-gd-2 text-ink">
              Simplifying how you plan Nepal
            </h2>
            <p className="gd-body mt-gd-4 text-muted">
              GhumDhim is a smart Nepal travel planner that helps tourists
              discover destinations, build itineraries, and book verified hotels,
              guides, activities and packages — all in one place.
            </p>

            <div className="mt-gd-6 grid gap-gd-4 sm:grid-cols-2">
              <div className="rounded-gd-xl border border-line p-gd-4">
                <Target className="h-5 w-5 text-brand" />
                <h3 className="gd-h4 mt-gd-2 text-ink">Mission</h3>
                <p className="gd-body-sm mt-gd-1 text-muted">
                  Make Nepal travel planning simple, personalized and trustworthy.
                </p>
              </div>
              <div className="rounded-gd-xl border border-line p-gd-4">
                <Eye className="h-5 w-5 text-brand" />
                <h3 className="gd-h4 mt-gd-2 text-ink">Vision</h3>
                <p className="gd-body-sm mt-gd-1 text-muted">
                  Become Nepal’s go-to companion for exploring and experiencing.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-gd-10">
          <p className="gd-caption font-bold uppercase tracking-[0.14em] text-brand">
            Team
          </p>
          <h2 className="gd-h3 mt-gd-2 text-ink">The FYP crew behind GhumDhim</h2>
          <div className="mt-gd-5 grid gap-gd-4 sm:grid-cols-2 lg:grid-cols-4">
            {team.map((member) => (
              <div
                key={member.name}
                className="rounded-gd-xl border border-line bg-surface/40 p-gd-5"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand">
                  {member.name
                    .split(' ')
                    .map((w) => w[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <h3 className="gd-h4 mt-gd-3 text-ink">{member.name}</h3>
                <p className="gd-caption mt-1 text-muted">{member.role}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-gd-10 grid gap-gd-4 sm:grid-cols-2 lg:grid-cols-4">
          {values.map(({ icon: Icon, title, text }) => (
            <div
              key={title}
              className="rounded-gd-xl border border-line bg-surface/60 p-gd-5"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-brand">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="gd-h4 mt-gd-3 text-ink">{title}</h3>
              <p className="gd-caption mt-1 text-muted">{text}</p>
            </div>
          ))}
        </div>
      </Container>
    </section>
  )
}
