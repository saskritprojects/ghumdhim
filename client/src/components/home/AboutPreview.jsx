import { Target, Eye } from 'lucide-react'
import BrandWordmark from '../BrandWordmark'
import Button from '../ui/Button'
import Section from '../ui/Section'
import Reveal from '../ui/Reveal'
import { heroAbout } from '../../assets/heroes'
import HeroImage from '../ui/HeroImage'
import { useLanguage } from '../../context/LanguageContext'

export default function AboutPreview() {
  const { t } = useLanguage()

  return (
    <Section size="lg" className="bg-surface">
      <div className="grid items-center gap-gd-10 lg:grid-cols-2 lg:gap-gd-12">
        <Reveal className="relative overflow-hidden rounded-gd-2xl">
          <HeroImage
            src={heroAbout}
            alt="Exploring Nepal with GhumDhim"
            className="h-[340px] w-full object-cover sm:h-[400px]"
          />
          <div className="absolute inset-0 bg-gradient-to-tr from-[#1a2433]/55 via-transparent to-transparent" />
          <div className="absolute bottom-5 left-5 right-5 rounded-gd-xl bg-white/95 p-gd-4 backdrop-blur">
            <BrandWordmark size="md" />
            <p className="gd-body-sm mt-gd-1 text-muted">
              {t(
                'Smart Nepal Travel Planner for every kind of traveller.',
                'Smart Nepal Travel Planner for every kind of traveller.'
              )}
            </p>
          </div>
        </Reveal>

        <Reveal delay={100}>
          <p className="gd-caption font-semibold uppercase tracking-[0.14em] text-brand">
            {t('About Us', 'About Us')}
          </p>
          <h2 className="gd-h2 mt-gd-2 text-ink">
            {t('Simplifying how you plan Nepal', 'Simplifying how you plan Nepal')}
          </h2>
          <p className="gd-body mt-gd-4 text-muted">
            {t(
              'GhumDhim helps tourists discover destinations, generate smart itineraries, and book verified hotels, guides and activities — all in one place designed for Nepal tourism.',
              'GhumDhim helps tourists discover destinations, generate smart itineraries, and book verified hotels, guides and activities — all in one place designed for Nepal tourism.'
            )}
          </p>

          <div className="mt-gd-6 grid gap-gd-4 sm:grid-cols-2">
            <div className="gd-card-border !p-gd-4">
              <Target className="h-5 w-5 text-brand" />
              <h3 className="gd-h4 mt-gd-2 text-ink">{t('Mission', 'Mission')}</h3>
              <p className="gd-body-sm mt-gd-1 text-muted">
                {t(
                  'Make Nepal travel planning simple, personalized and trustworthy.',
                  'Make Nepal travel planning simple, personalized and trustworthy.'
                )}
              </p>
            </div>
            <div className="gd-card-border !p-gd-4">
              <Eye className="h-5 w-5 text-brand" />
              <h3 className="gd-h4 mt-gd-2 text-ink">{t('Vision', 'Vision')}</h3>
              <p className="gd-body-sm mt-gd-1 text-muted">
                {t(
                  'Become Nepal’s go-to smart companion for exploring and experiencing.',
                  'Become Nepal’s go-to smart companion for exploring and experiencing.'
                )}
              </p>
            </div>
          </div>

          <Button to="/contact#about" className="mt-gd-8">
            {t('Learn more about us', 'Learn more about us')}
          </Button>
        </Reveal>
      </div>
    </Section>
  )
}
