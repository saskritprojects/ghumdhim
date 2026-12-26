import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, ChevronRight } from 'lucide-react'
import Section from '../ui/Section'
import Reveal from '../ui/Reveal'
import SectionHeader from './SectionHeader'
import { useLanguage } from '../../context/LanguageContext'
import { resolveApiUrl } from '../../utils/api'
import { resolveMediaUrl } from '../../utils/mediaUrl'

export default function PopularDestinations() {
  const { t } = useLanguage()
  const [destinations, setDestinations] = useState([])
  const scrollerRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    fetch(resolveApiUrl('/api/destinations/popular'), { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (!cancelled && Array.isArray(data) && data.length) {
          setDestinations(data)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const scrollNext = () => {
    scrollerRef.current?.scrollBy({ left: 280, behavior: 'smooth' })
  }

  return (
    <Section className="bg-bg gd-popular-dest-section">
      <Reveal>
        <SectionHeader
          title="Popular Destinations"
          subtitle="Discover Nepal’s most loved places — from lakeside cities to Himalayan trails."
          actionLabel="View All Destinations"
          actionTo="/destinations"
        />
      </Reveal>

      {destinations.length > 0 ? (
        <Reveal delay={80} className="relative">
          <div ref={scrollerRef} className="flex gap-gd-4 overflow-x-auto pb-gd-2">
            {destinations.map((place) => (
              <Link
                key={place.id}
                to={`/destinations/${place.id}`}
                className="gd-destination-card relative h-[260px] w-[210px] shrink-0 overflow-hidden rounded-gd-xl sm:h-[280px] sm:w-[220px]"
                style={{
                  backgroundImage: `url(${resolveMediaUrl(place.image)})`,
                }}
              >
                <div className="absolute inset-x-0 bottom-0 z-10 p-gd-4 text-white">
                  <h3 className="gd-h4 text-white">{t(place.name, place.name)}</h3>
                  <p className="gd-caption mt-gd-2 flex items-center gap-1 text-white/90">
                    <MapPin className="h-3.5 w-3.5" />
                    {t(place.tagline, place.tagline)}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          <button
            type="button"
            onClick={scrollNext}
            aria-label={t('Next destinations', 'Next destinations')}
            className="absolute -right-1 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-panel text-ink shadow-md transition hover:text-brand sm:flex"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </Reveal>
      ) : null}
    </Section>
  )
}
