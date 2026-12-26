import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Clock, MapPin, Star } from 'lucide-react'
import Section from '../ui/Section'
import Reveal from '../ui/Reveal'
import SectionHeader from './SectionHeader'
import { offerEndsLabel, OfferRibbon } from '../hotels/OfferPrice'
import { useLanguage } from '../../context/LanguageContext'
import { resolveApiUrl } from '../../utils/api'
import { hasPublicRating, publicRatingLabel } from '../../utils/ratings'

function OfferCard({ hotel }) {
  const { t, tMoney, tNumber } = useLanguage()
  const endsIn = offerEndsLabel(hotel.offerTill)
  const was = Number(hotel.originalPrice || 0)
  const now = Number(hotel.effectivePrice || hotel.pricePerNight || 0)

  return (
    <Link to={`/hotels/${hotel.id || hotel.slug}`} className="gd-ofc">
      <div className="gd-ofc-media">
        <img src={hotel.image} alt={hotel.name} loading="lazy" />
        <OfferRibbon
          discountPercentage={hotel.discountPercentage}
          className="is-sm"
        />
        {hasPublicRating(hotel) ? (
          <span className="gd-ofc-rating">
            <Star className="h-3 w-3 fill-[#f5a623] text-[#f5a623]" />
            {tNumber(publicRatingLabel(hotel))}
          </span>
        ) : (
          <span className="gd-ofc-rating">{t('New', 'New')}</span>
        )}
      </div>

      <div className="gd-ofc-body">
        <h3 className="gd-ofc-name">{hotel.name}</h3>
        <p className="gd-ofc-place">
          <MapPin className="h-3 w-3" />
          {hotel.destination || hotel.location}
        </p>

        <div className="gd-ofc-foot">
          <span className="gd-ofc-price">
            {was > now ? <em>{tMoney(was)}</em> : null}
            <strong>{tMoney(now)}</strong>
            <i>{t('/ night', '/ night')}</i>
          </span>
          {endsIn ? (
            <span className="gd-ofc-ends">
              <Clock className="h-3 w-3" />
              {endsIn}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  )
}

export default function OffersForYou() {
  const { t } = useLanguage()
  const [hotels, setHotels] = useState([])
  const [loading, setLoading] = useState(true)
  const scrollerRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    fetch(resolveApiUrl('/api/hotels/offers?limit=16'))
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (cancelled) return
        const list = Array.isArray(data)
          ? data.filter((h) => h.hasActiveOffer)
          : []
        setHotels(list)
      })
      .catch(() => {
        if (!cancelled) setHotels([])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const scrollByCard = (dir) => {
    const el = scrollerRef.current
    if (!el) return
    const card = el.querySelector('.gd-offers-slide')
    const step = (card?.offsetWidth || 280) + 16
    el.scrollBy({ left: dir * step, behavior: 'smooth' })
  }

  if (!loading && hotels.length === 0) return null

  return (
    <Section className="bg-bg gd-offers-section">
      <Reveal>
        <SectionHeader
          title="Offers for You"
          subtitle="Live hotel deals — tap a card to book before the offer ends."
          actionLabel="Browse hotels"
          actionTo="/hotels"
        />
      </Reveal>

      {loading ? (
        <p className="gd-body-sm text-muted">{t('Loading offers…', 'Loading offers…')}</p>
      ) : (
        <Reveal delay={80}>
          <div className="gd-offers-rail">
            <button
              type="button"
              className="gd-offers-nav is-prev"
              aria-label="Previous offers"
              onClick={() => scrollByCard(-1)}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div ref={scrollerRef} className="gd-offers-track">
              {hotels.map((hotel) => (
                <div key={hotel.id || hotel._id} className="gd-offers-slide">
                  <OfferCard hotel={hotel} />
                </div>
              ))}
            </div>

            <button
              type="button"
              className="gd-offers-nav is-next"
              aria-label="Next offers"
              onClick={() => scrollByCard(1)}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </Reveal>
      )}
    </Section>
  )
}
