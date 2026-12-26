import {
  Target,
  Eye,
  BrainCircuit,
  ShieldCheck,
  Wallet,
  MapPinned,
} from 'lucide-react'
import Container from '../ui/Container'

const cards = [
  {
    icon: Target,
    title: 'Mission',
    text: 'Make Nepal travel planning simple, personalized and trustworthy.',
  },
  {
    icon: Eye,
    title: 'Vision',
    text: 'Become Nepal’s go-to companion for exploring and experiencing.',
  },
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

export default function ContactAboutSection() {
  return (
    <section id="about" className="scroll-mt-24 border-b border-line bg-panel py-gd-10 sm:py-gd-12">
      <Container wide>
        <div>
          <p className="gd-caption font-bold uppercase tracking-[0.14em] text-brand">
            About GhumDhim
          </p>
          <h2 className="gd-h2 mt-gd-2 text-ink">
            Simplifying how you plan Nepal
          </h2>
          <p className="gd-about6-lead">
            GhumDhim is a smart Nepal travel planner that helps tourists
            discover destinations, build itineraries, and book verified hotels,
            guides, activities and packages — all in one place.
          </p>
        </div>

        <div className="gd-about6">
          {cards.map(({ icon: Icon, title, text }) => (
            <article key={title} className="gd-about6-card">
              <span className="gd-about6-icon">
                <Icon className="h-5 w-5" />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </Container>
    </section>
  )
}
