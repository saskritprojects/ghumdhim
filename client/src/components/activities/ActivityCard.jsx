import { Link } from 'react-router-dom'
import { Heart, MapPin, Clock, Star } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { addToWishlist, canUseWishlist } from '../../utils/wishlist'
import { hasPublicRating, publicRatingLabel, reviewCountOf } from '../../utils/ratings'

export default function ActivityCard({ activity }) {
  const { token, isAuthenticated, user } = useAuth()
  const toast = useToast()
  const detailTo = `/activities/${activity.id || activity.slug}`
  const showWishlist = canUseWishlist(user?.role)

  const save = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const res = await addToWishlist({
      token,
      itemType: 'activity',
      itemId: activity._id,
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
      <div className="relative h-44 overflow-hidden">
        <img
          src={activity.image}
          alt={activity.name}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <span className="pointer-events-none absolute left-3 top-3 rounded-gd-md bg-white/95 px-2.5 py-1 text-[11px] font-bold text-brand">
          {activity.category}
        </span>
        {showWishlist ? (
          <button
            type="button"
            aria-label="Save activity"
            onClick={save}
            className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-muted transition hover:text-brand"
          >
            <Heart className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-gd-4">
        <h3 className="gd-h4 text-ink transition group-hover:text-brand">
          {activity.name}
        </h3>
        <p className="gd-caption mt-1.5 flex items-center gap-1 text-muted">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-brand" />
          <span className="truncate">{activity.location}</span>
        </p>
        <div className="mt-gd-2 flex flex-wrap items-center gap-x-gd-3 gap-y-1 gd-caption text-muted">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-brand" />
            {activity.duration}
          </span>
          <span className="inline-flex items-center gap-1">
            {hasPublicRating(activity) ? (
              <>
                <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#f5a623]" />
                {publicRatingLabel(activity)}
                {` (${reviewCountOf(activity)})`}
              </>
            ) : (
              'No reviews yet'
            )}
          </span>
        </div>
        <div className="mt-auto flex items-end justify-between gap-gd-3 pt-gd-4">
          <p>
            <span className="gd-body-sm font-bold text-brand">
              NPR {Number(activity.price || 0).toLocaleString()}
            </span>
            <span className="gd-caption block text-muted">per person</span>
          </p>
          <span className="gd-btn gd-btn-outline h-9 shrink-0 px-4 text-[13px]">
            View Details
          </span>
        </div>
      </div>
    </Link>
  )
}
