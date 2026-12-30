import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Languages, Star, BadgeCheck } from 'lucide-react'
import Section from '../ui/Section'
import Reveal from '../ui/Reveal'
import SectionHeader from './SectionHeader'
import { useLanguage } from '../../context/LanguageContext'
import { resolveApiUrl } from '../../utils/api'
import { hasPublicRating, publicRatingLabel } from '../../utils/ratings'
import AvatarImage from '../ui/AvatarImage'

function languageLabel(languages, t) {
  if (Array.isArray(languages)) {
    return languages.map((l) => t(l, l)).join(', ')
  }
  if (!languages) return ''
  return t(languages, languages)
}

export default function RecommendedGuides() {
  const { t, tNumber, tMoney } = useLanguage()
  const [guides, setGuides] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetch(resolveApiUrl('/api/guides/popular'), { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (!cancelled && Array.isArray(data) && data.length) {
          setGuides(data)
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <Section className="bg-bg">
      <Reveal>
        <SectionHeader
          title="Recommended Guides"
          subtitle="Travel with verified local guides who know Nepal’s trails, culture and stories."
          actionLabel="View All Guides"
          actionTo="/guides"
        />
      </Reveal>

      {loading ? <p className="gd-body-sm text-muted">{t('Loading guides…', 'Loading guides…')}</p> : null}
      {!loading ? (
      <Reveal delay={80} stagger className="gd-grid-cards gd-grid-cards-2 gd-grid-cards-4">
        {guides.map((guide) => (
          <Link
            key={guide.id}
            to={`/guides/${guide.id}`}
            className="gd-card-border block"
          >
            <div className="flex items-center gap-gd-3">
              <AvatarImage
                src={guide.image}
                name={guide.name}
                className="h-14 w-14 rounded-full object-cover"
              />
              <div>
                <h3 className="gd-h4 flex items-center gap-1.5 text-ink">
                  {guide.name}
                  <BadgeCheck className="h-4 w-4 text-brand" />
                </h3>
                <p className="gd-caption text-muted">
                  {t(guide.specialty || guide.specialization || guide.title, guide.specialty || guide.specialization || guide.title)}
                </p>
              </div>
            </div>
            <p className="gd-caption mt-gd-4 flex items-center gap-1.5 text-muted">
              <Languages className="h-3.5 w-3.5 text-brand" />
              {languageLabel(guide.languages, t)}
            </p>
            <div className="mt-gd-4 flex items-center justify-between border-t border-line pt-gd-3">
              <span className="gd-body-sm inline-flex items-center gap-1 font-bold text-ink">
                {hasPublicRating(guide) ? (
                  <>
                    <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#f5a623]" />
                    {tNumber(publicRatingLabel(guide))}
                  </>
                ) : (
                  t('No reviews yet', 'No reviews yet')
                )}
              </span>
              <span className="gd-body-sm font-semibold text-brand">
                {guide.dailyRate ? `${tMoney(guide.dailyRate)}${t('/day', '/day')}` : (guide.rate || '')}
              </span>
            </div>
          </Link>
        ))}
      </Reveal>
      ) : null}
    </Section>
  )
}
