import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { MapPin, Star, ArrowRight } from 'lucide-react'
import Section from '../ui/Section'
import Reveal from '../ui/Reveal'
import SectionHeader from './SectionHeader'
import OfferPrice, { OfferRibbon } from '../hotels/OfferPrice'
import { useLanguage } from '../../context/LanguageContext'
import { resolveApiUrl } from '../../utils/api'
import { hasPublicRating, publicRatingLabel } from '../../utils/ratings'

export default function PopularHotels() {
  const { t, tNumber } = useLanguage()
  const [hotels, setHotels] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    fetch(resolveApiUrl('/api/hotels/popular'), { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (!cancelled && Array.isArray(data) && data.length) {
          setHotels(data)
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
          title="Popular Hotels"
          subtitle="Stay at verified hotels chosen for comfort, location and traveler reviews."
          actionLabel="View All Hotels"
          actionTo="/hotels"
        />
      </Reveal>

      {loading ? <p className="gd-body-sm text-muted">{t('Loading hotels…', 'Loading hotels…')}</p> : null}
      {!loading ? (
      <Reveal delay={80} stagger className="gd-grid-cards gd-grid-cards-2 gd-grid-cards-4">
        {hotels.map((hotel) => (
          <Link
            key={hotel.id}
            to={`/hotels/${hotel.id}`}
            className="gd-card-media group block"
          >
            <div className="relative h-44 overflow-hidden">
              <img
                src={hotel.image}
                alt={hotel.name}
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
              {hotel.hasActiveOffer ? (
                <OfferRibbon discountPercentage={hotel.discountPercentage} />
              ) : null}
              {hasPublicRating(hotel) ? (
                <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 gd-caption font-bold text-ink">
                  <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#f5a623]" />
                  {tNumber(publicRatingLabel(hotel))}
                </span>
              ) : (
                <span className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1 gd-caption font-bold text-muted">
                  {t('No reviews yet', 'No reviews yet')}
                </span>
              )}
            </div>
            <div className="p-gd-5">
              <h3 className="gd-h4 text-ink">{hotel.name}</h3>
              <p className="gd-caption mt-gd-2 flex items-center gap-1 text-muted">
                <MapPin className="h-3.5 w-3.5 text-brand" />
                {t(hotel.destination || hotel.place, hotel.destination || hotel.place)}
              </p>
              <div className="mt-gd-3 flex items-center justify-between">
                <OfferPrice
                  originalPrice={hotel.originalPrice || hotel.pricePerNight || hotel.price}
                  effectivePrice={
                    hotel.effectivePrice || hotel.pricePerNight || hotel.price
                  }
                  discountPercentage={hotel.discountPercentage}
                  hasActiveOffer={hotel.hasActiveOffer}
                  suffix="/ night"
                  layout="stack"
                  showBadge={false}
                />
                <span className="gd-caption inline-flex items-center gap-0.5 font-semibold text-brand">
                  {t('Details', 'Details')}
                  <ArrowRight className="h-3.5 w-3.5" />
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
