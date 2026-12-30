import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Users, ArrowRight } from 'lucide-react'
import Section from '../ui/Section'
import Reveal from '../ui/Reveal'
import SectionHeader from './SectionHeader'
import { useLanguage } from '../../context/LanguageContext'
import { resolveApiUrl } from '../../utils/api'

function packageHighlights(pkg) {
  const tags = [pkg.badge, pkg.tripType, pkg.destination].filter(Boolean)
  return tags.slice(0, 3)
}

function peopleLabel(pkg, t) {
  if (pkg.people) return t(pkg.people, pkg.people)
  if (pkg.maxTravellers) return `${pkg.maxTravellers} ${t('travellers', 'travellers')}`
  return ''
}

export default function FeaturedPackages() {
  const { t, tMoney, toNepaliDigits, lang } = useLanguage()
  const [packages, setPackages] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetch(resolveApiUrl('/api/packages/popular'), { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (!cancelled && Array.isArray(data)) {
          setPackages(data)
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
          title="Tourism Packages"
          subtitle="Ready-made trips combining destinations, stays, guides and activities."
          actionLabel="View All Packages"
          actionTo="/packages"
        />
      </Reveal>

      {loading ? <p className="gd-body-sm text-muted">{t('Loading packages…', 'Loading packages…')}</p> : null}
      {!loading ? (
      <Reveal delay={80} stagger className="gd-grid-cards gd-grid-cards-2 gd-grid-cards-4">
        {packages.map((pkg) => {
          const highlights = pkg.highlights || packageHighlights(pkg)
          const travellers = peopleLabel(pkg, t)
          const dCount = pkg.durationDays || 3
          const nCount = Math.max(1, dCount - 1)
          const days =
            lang === 'ne'
              ? `${toNepaliDigits(dCount)} दिन / ${toNepaliDigits(nCount)} रात`
              : (pkg.days || pkg.durationLabel || `${dCount} Days / ${nCount} Nights`)

          return (
            <Link
              key={pkg.id}
              to={`/packages/${pkg.id}`}
              className="gd-card-border group block overflow-hidden !p-0"
            >
              <div className="relative h-52 overflow-hidden">
                <img
                  src={pkg.image}
                  alt={pkg.name}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 flex flex-wrap gap-gd-2">
                  {highlights.map((item) => (
                    <span
                      key={item}
                      className="rounded-full bg-white/95 px-2.5 py-1 gd-caption font-semibold text-ink"
                    >
                      {t(item, item)}
                    </span>
                  ))}
                </div>
              </div>
              <div className="p-gd-5">
                <h3 className="gd-h3 text-ink">{t(pkg.name, pkg.name)}</h3>
                <div className="mt-gd-3 flex flex-wrap gap-gd-4 gd-caption text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5 text-brand" />
                    {days}
                  </span>
                  {travellers ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-brand" />
                      {travellers}
                    </span>
                  ) : null}
                </div>
                <div className="mt-gd-4 flex items-center justify-between border-t border-line pt-gd-4">
                  <p className="gd-body-sm font-bold text-ink">
                    {t('From', 'From')} {tMoney(pkg.price)}
                  </p>
                  <span className="gd-body-sm inline-flex items-center gap-1 font-semibold text-brand">
                    {t('Explore', 'Explore')}
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </div>
            </Link>
          )
        })}
      </Reveal>
      ) : null}
    </Section>
  )
}
