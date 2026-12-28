import { Link } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Heart, MapPin, Mountain, CalendarDays } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { addToWishlist, canUseWishlist } from '../../utils/wishlist'
import { resolveMediaUrl } from '../../utils/mediaUrl'

const FALLBACK_DESTINATION_IMAGE =
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1600&q=85'

const categoryStyles = {
  popular: 'bg-brand text-white',
  cultural: 'bg-[#e07a2f] text-white',
  nature: 'bg-[#2f8f6b] text-white',
  adventure: 'bg-[#3b7ddd] text-white',
  wildlife: 'bg-[#8b6b3d] text-white',
  trekking: 'bg-[#5b6575] text-white',
  other: 'bg-ink text-white',
}

export default function DestinationCard({ place }) {
  const { token, isAuthenticated, user } = useAuth()
  const toast = useToast()
  const resolvedImage = resolveMediaUrl(place.image) || FALLBACK_DESTINATION_IMAGE
  const [imgSrc, setImgSrc] = useState(resolvedImage)

  useEffect(() => {
    setImgSrc(resolveMediaUrl(place.image) || FALLBACK_DESTINATION_IMAGE)
  }, [place.image])
  const showWishlist = canUseWishlist(user?.role)
  const badge =
    place.category?.charAt(0).toUpperCase() + place.category?.slice(1) || 'Place'

  const save = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const itemId = place._id
    const res = await addToWishlist({
      token,
      itemType: 'destination',
      itemId,
      isAuthenticated,
      role: user?.role,
    })
    if (res.ok) toast.success(res.message)
    else toast.info(res.message)
  }

  return (
    <Link
      to={`/destinations/${place.id || place.slug}`}
      className="gd-card-media group block overflow-hidden"
    >
      <div className="relative h-40 overflow-hidden sm:h-44">
        <img
          src={imgSrc}
          alt={place.name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          onError={() => setImgSrc(FALLBACK_DESTINATION_IMAGE)}
        />
        <span
          className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold ${categoryStyles[place.category] || categoryStyles.other}`}
        >
          {badge}
        </span>
        {showWishlist ? (
          <button
            type="button"
            aria-label="Save to wishlist"
            onClick={save}
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-muted transition hover:text-brand"
          >
            <Heart className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="p-gd-4">
        <h3 className="gd-h4 text-ink">{place.name}</h3>
        <p className="gd-caption mt-1 flex items-center gap-1 text-muted">
          <MapPin className="h-3.5 w-3.5 text-brand" />
          {place.region}, {place.province} Province
        </p>
        <p className="gd-body-sm mt-gd-2 line-clamp-2 text-muted">
          {place.description || place.tagline}
        </p>
        <div className="mt-gd-3 flex flex-wrap items-center gap-gd-3 border-t border-line pt-gd-3 gd-caption text-muted">
          {place.elevation && (
            <span className="inline-flex items-center gap-1">
              <Mountain className="h-3.5 w-3.5 text-brand" />
              {place.elevation}
            </span>
          )}
          {place.bestTime && (
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5 text-brand" />
              {place.bestTime}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
