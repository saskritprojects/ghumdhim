import { ArrowRight, Play } from 'lucide-react'
import HeroCarousel from './HeroCarousel'
import BrandWordmark from '../BrandWordmark'
import Container from '../ui/Container'
import Button from '../ui/Button'
import SearchPanel from './SearchPanel'
import { useLanguage } from '../../context/LanguageContext'

export default function HeroSection() {
  const { t } = useLanguage()

  return (
    <section className="relative">
      <div className="relative min-h-[560px] overflow-hidden sm:min-h-[620px] lg:min-h-[680px]">
        <HeroCarousel />
        <div className="gd-hero-overlay absolute inset-0" />

        <Container className="relative flex h-full flex-col justify-start pb-gd-20 pt-28 sm:pb-24 sm:pt-36 lg:pb-28 lg:pt-40">
          <p className="gd-animate-fade-up font-script text-[2rem] font-medium italic leading-none text-brand sm:text-[2.6rem] lg:text-[3rem]">
            {t('Explore the Wonders of', 'Explore the Wonders of')}
          </p>
          <h1 className="gd-display gd-animate-fade-up-delay mt-gd-2 flex max-w-2xl flex-wrap items-center gap-x-gd-3 gap-y-gd-1 text-ink">
            <span>{t('Nepal with', 'Nepal with')}</span>
            <BrandWordmark size="xl" className="translate-y-0.5" />
          </h1>
          <p className="gd-body-lg gd-animate-fade-up-delay-2 mt-gd-4 max-w-md text-muted">
            {t(
              'Your smart travel companion for discovering, planning and experiencing the beauty of Nepal.',
              'Your smart travel companion for discovering, planning and experiencing the beauty of Nepal.'
            )}
          </p>

          <div className="gd-animate-fade-up-delay-2 mt-gd-8 flex flex-wrap items-center gap-gd-3 sm:gap-gd-4">
            <Button to="/plan" size="lg">
              {t('Plan your trip', 'Plan your trip')}
              <ArrowRight className="h-4 w-4 text-[var(--color-logo-blue)]" />
            </Button>
            <Button to="/destinations" variant="secondary" size="lg">
              {t('Explore Destinations', 'Explore Destinations')}
            </Button>
            <Button
              href="#how-it-works"
              variant="ghost"
              size="lg"
              className="gd-hero-how"
            >
              <span className="gd-hero-how-play">
                <Play className="h-3.5 w-3.5 fill-current" />
              </span>
              {t('How It Works', 'How It Works')}
            </Button>
          </div>
        </Container>
      </div>

      <div className="gd-animate-float-in relative z-20 -mt-gd-12 sm:-mt-gd-16 lg:-mt-gd-20">
        <Container>
          <SearchPanel />
        </Container>
      </div>
    </section>
  )
}
