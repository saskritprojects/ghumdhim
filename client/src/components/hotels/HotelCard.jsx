import { Link } from 'react-router-dom'
import { Clock, Heart, MapPin, Star } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { addToWishlist, canUseWishlist } from '../../utils/wishlist'
import OfferPrice, { offerEndsLabel, OfferRibbon } from './OfferPrice'
import { hasPublicRating, publicRatingLabel, reviewCountOf } from '../../utils/ratings'

function Stars({ count }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-[13px] text-[#f5a623]">
      {Array.from({ length: 5 }).map((_, i) => (
        <span key={i} className={i < count ? 'opacity-100' : 'text-line'}>
          ★
        </span>
      ))}
    </span>
  )
}

function roomTypeLabels(hotel) {
  const fromApi = (hotel.roomTypes || [])
    .map((t) => String(t).trim())
    .filter(Boolean)
  if (fromApi.length) return [...new Set(fromApi)]
  const fromRooms = (hotel.rooms || [])
    .map((room) => {
      const type = String(room?.type || '').trim()
      if (type && !/^double$/i.test(type)) return type
      const name = String(room?.name || '')
      if (/deluxe/i.test(name)) return 'Deluxe'
      if (/standard/i.test(name)) return 'Standard'
      return name.replace(/\s*room\s*/i, '').trim() || type
    })
    .filter(Boolean)
  return [...new Set(fromRooms)]
}

export default function HotelCard({ hotel }) {
  const { token, isAuthenticated, user } = useAuth()
  const toast = useToast()
  const roomTypes = roomTypeLabels(hotel)
  const detailTo = `/hotels/${hotel.id || hotel.slug}`
  const offerEnds = hotel.hasActiveOffer ? offerEndsLabel(hotel.offerTill) : ''
  const showWishlist = canUseWishlist(user?.role)

  const save = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const res = await addToWishlist({
      token,
      itemType: 'hotel',
      itemId: hotel._id,
      isAuthenticated,
      role: user?.role,
    })
    if (res.ok) toast.success(res.message)
    else toast.info(res.message)
  }

  return (
    <Link
      to={detailTo}
      className="gd-card-media group flex h-full flex-col overflow-hidden"
    >
      <div className="relative h-44 overflow-hidden sm:h-48">
        <img
          src={hotel.image}
          alt={hotel.name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />

        {hotel.hasActiveOffer ? (
          <OfferRibbon discountPercentage={hotel.discountPercentage} />
        ) : hotel.propertyType ? (
          <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-ink shadow-sm">
            {hotel.propertyType}
          </span>
        ) : null}

        {showWishlist ? (
          <button
            type="button"
            aria-label="Save hotel"
            onClick={save}
            className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-muted shadow-sm transition hover:text-brand"
          >
            <Heart className="h-4 w-4" />
          </button>
        ) : null}

        <span className="pointer-events-none absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full bg-ink/85 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-sm">
          {hasPublicRating(hotel) ? (
            <>
              <Star className="h-3 w-3 fill-[#f5a623] text-[#f5a623]" />
              {publicRatingLabel(hotel)}
              <span className="font-medium text-white/80">
                ({reviewCountOf(hotel)})
              </span>
            </>
          ) : (
            'No reviews yet'
          )}
        </span>

        {hotel.isFeatured && (
          <span className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-brand px-2.5 py-1 text-[11px] font-bold text-white">
            Featured
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-gd-4">
        <h3 className="gd-h4 line-clamp-2 text-ink transition group-hover:text-brand">
          {hotel.name}
        </h3>

        <div className="mt-1">
          <Stars count={hotel.stars || 0} />
        </div>

        <p className="gd-caption mt-1.5 flex items-center gap-1 text-muted">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-brand" />
          <span className="line-clamp-1">{hotel.location}</span>
        </p>

        <p className="gd-body-sm mt-gd-2 line-clamp-2 text-muted">
          {hotel.description}
        </p>

        {roomTypes.length > 0 && (
          <p className="mt-gd-3 text-[12px] font-semibold tracking-wide text-muted">
            {roomTypes.join(' | ')}
          </p>
        )}

        <div className="mt-auto border-t border-line pt-gd-3">
          <div className="mb-gd-3">
            {hotel.hasActiveOffer ? null : (
              <p className="gd-caption text-muted">From</p>
            )}
            <OfferPrice
              originalPrice={hotel.originalPrice || hotel.pricePerNight}
              effectivePrice={hotel.effectivePrice || hotel.pricePerNight}
              hasActiveOffer={hotel.hasActiveOffer}
              suffix="/ night"
              layout="stack"
              showBadge={false}
              showPercent={false}
            />
          </div>

          {offerEnds ? (
            <span className="gd-card-cta is-offer-only">
              <span className="gd-card-cta-face is-offer">
                <Clock className="h-3.5 w-3.5" />
                {offerEnds}
              </span>
            </span>
          ) : (
            <span className="gd-card-cta">
              <span className="gd-card-cta-face is-primary">View Details</span>
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
