import {
  UserRoundPlus,
  SlidersHorizontal,
  Route,
  CalendarCheck,
} from 'lucide-react'
import BrandWordmark from '../BrandWordmark'
import Section from '../ui/Section'
import Reveal from '../ui/Reveal'
import Button from '../ui/Button'
import { useLanguage } from '../../context/LanguageContext'

const steps = [
  {
    step: '01',
    title: 'Create your profile',
    description:
      'Sign up as a tourist and share your travel style, interests and budget.',
    icon: UserRoundPlus,
  },
  {
    step: '02',
    title: 'Tell us your trip',
    description:
      'Enter destination ideas, travel dates, travellers and preferences.',
    icon: SlidersHorizontal,
  },
  {
    step: '03',
    title: 'Get a smart itinerary',
    description:
      'Receive AI-powered destination recommendations and a day-by-day plan.',
    icon: Route,
  },
  {
    step: '04',
    title: 'Book & experience',
    description:
      'Reserve hotels, guides and activities — then enjoy Nepal with confidence.',
    icon: CalendarCheck,
  },
]

export default function HowItWorks() {
  const { t, toNepaliDigits, lang } = useLanguage()

  return (
    <Section id="how-it-works" size="lg" className="bg-bg">
      <Reveal className="mx-auto max-w-2xl text-center">
        <p className="gd-caption font-semibold uppercase tracking-[0.14em] text-brand">
          {t('Simple travel planning', 'Simple travel planning')}
        </p>
        <h2 className="gd-h2 mt-gd-2 text-ink">
          {t('How it works with', 'How it works with')}{' '}
          <BrandWordmark size="lg" className="inline-block align-middle" />
        </h2>
        <p className="gd-body-sm mt-gd-3 text-muted">
          {t(
            'From preferences to bookings — plan your Nepal trip in four clear steps.',
            'From preferences to bookings — plan your Nepal trip in four clear steps.'
          )}
        </p>
      </Reveal>

      <Reveal delay={80} stagger className="mt-gd-10 gd-grid-cards gd-grid-cards-2 gd-grid-cards-4">
        {steps.map(({ step, title, description, icon: Icon }) => (
          <div key={step} className="gd-how-card" tabIndex={0}>
            <span className="gd-caption font-bold tracking-wider text-brand">
              {lang === 'ne' ? `चरण ${toNepaliDigits(step)}` : `STEP ${step}`}
            </span>
            <span className="mt-gd-4 flex h-12 w-12 items-center justify-center rounded-gd-lg bg-brand-soft text-brand">
              <Icon className="h-6 w-6" strokeWidth={1.85} />
            </span>
            <h3 className="gd-h3 mt-gd-4 text-ink">{t(title, title)}</h3>
            <p className="gd-body-sm mt-gd-2 text-muted">{t(description, description)}</p>
          </div>
        ))}
      </Reveal>

      <Reveal delay={160} className="mt-gd-10 flex justify-center">
        <Button to="/plan" size="lg">
          {t('Start planning your trip', 'Start planning your trip')}
        </Button>
      </Reveal>
    </Section>
  )
}
