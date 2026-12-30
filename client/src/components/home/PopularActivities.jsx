import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, MapPin } from 'lucide-react'
import Section from '../ui/Section'
import Reveal from '../ui/Reveal'
import SectionHeader from './SectionHeader'
import { useLanguage } from '../../context/LanguageContext'
import { resolveApiUrl } from '../../utils/api'

export default function PopularActivities() {
  const { t, tMoney } = useLanguage()
  const [activities, setActivities] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetch(resolveApiUrl('/api/activities/popular'), { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (!cancelled && Array.isArray(data) && data.length) {
          setActivities(data)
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
    <Section className="bg-surface">
      <Reveal>
        <SectionHeader
          title="Popular Activities"
          subtitle="Book unforgettable experiences — from adventure thrills to cultural moments."
          actionLabel="View All Activities"
          actionTo="/activities"
        />
      </Reveal>

      {loading ? <p className="gd-body-sm text-muted">{t('Loading activities…', 'Loading activities…')}</p> : null}
      {!loading ? (
      <Reveal delay={80} stagger className="gd-grid-cards gd-grid-cards-2 gd-grid-cards-4">
        {activities.map((activity) => (
          <Link
            key={activity.id}
            to={`/activities/${activity.id}`}
            className="gd-card-media group block"
          >
            <div className="relative h-44 overflow-hidden">
              <img
                src={activity.image || activity.cover}
                alt={activity.name}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
            </div>
            <div className="p-gd-5">
              <h3 className="gd-h4 leading-snug text-ink">{t(activity.name, activity.name)}</h3>
              <p className="gd-caption mt-gd-2 flex items-center gap-1 text-muted">
                <MapPin className="h-3.5 w-3.5 text-brand" />
                {t(activity.destination || activity.place, activity.destination || activity.place)}
              </p>
              <div className="mt-gd-3 flex items-center justify-between gd-body-sm">
                <span className="inline-flex items-center gap-1 text-muted">
                  <Clock className="h-3.5 w-3.5" />
                  {t(activity.duration, activity.duration)}
                </span>
                <span className="font-bold text-brand">
                  {tMoney(activity.price)}
                </span>
              </div>
            </div>
          </Link>
        ))}
      </Reveal>
      ) : null}
    </Section>
  )
}
