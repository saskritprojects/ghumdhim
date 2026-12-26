import {
  BrainCircuit,
  ShieldCheck,
  Wallet,
  MapPinned,
  MessageCircle,
  Sparkles,
} from 'lucide-react'
import BrandWordmark from '../BrandWordmark'
import Section from '../ui/Section'
import Reveal from '../ui/Reveal'
import { useLanguage } from '../../context/LanguageContext'

const reasons = [
  {
    title: 'Smart recommendations',
    description:
      'Destinations matched to your budget, season, interests and travel style.',
    icon: BrainCircuit,
  },
  {
    title: 'Verified partners',
    description:
      'Book hotels, guides and activities that are reviewed and trusted.',
    icon: ShieldCheck,
  },
  {
    title: 'Budget-aware planning',
    description:
      'See estimated costs early and keep your trip within a realistic budget.',
    icon: Wallet,
  },
  {
    title: 'Map-ready itineraries',
    description:
      'Explore routes, attractions and meeting points on an interactive map.',
    icon: MapPinned,
  },
  {
    title: 'Direct chat support',
    description:
      'Message hotels and guides in-app when you need quick answers.',
    icon: MessageCircle,
  },
  {
    title: 'AI travel assistant',
    description:
      'Ask questions about Nepal destinations, itineraries and trip tips anytime.',
    icon: Sparkles,
  },
]

export default function WhyChooseUs() {
  const { t } = useLanguage()

  return (
    <Section size="lg" className="gd-why-choose">
      <Reveal className="mx-auto max-w-2xl text-center">
        <h2 className="gd-why-choose-title">
          {t('Why travellers choose', 'Why travellers choose')}{' '}
          <BrandWordmark size="lg" className="inline-block align-middle" />
        </h2>
        <p className="gd-why-choose-lead">
          {t(
            'Built for Nepal tourism — smarter planning, clearer bookings and a smoother journey from idea to experience.',
            'Built for Nepal tourism — smarter planning, clearer bookings and a smoother journey from idea to experience.'
          )}
        </p>
      </Reveal>

      <Reveal delay={80} stagger className="mt-gd-10 gd-grid-cards gd-grid-cards-2 gd-grid-cards-3">
        {reasons.map(({ title, description, icon: Icon }) => (
          <div key={title} className="gd-why-choose-card">
            <span className="gd-why-choose-icon">
              <Icon className="h-5 w-5" />
            </span>
            <h3>{t(title, title)}</h3>
            <p>{t(description, description)}</p>
          </div>
        ))}
      </Reveal>
    </Section>
  )
}
