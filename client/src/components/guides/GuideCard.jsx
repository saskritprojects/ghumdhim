import { Link } from 'react-router-dom'
import {
  Heart,
  BadgeCheck,
  Globe,
  MapPin,
  Clock,
  Star,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { addToWishlist, canUseWishlist } from '../../utils/wishlist'
import { hasPublicRating, publicRatingLabel, reviewCountOf } from '../../utils/ratings'
import AvatarImage from '../ui/AvatarImage'

export default function GuideCard({ guide }) {
  const { token, isAuthenticated, user } = useAuth()
  const toast = useToast()
  const detailTo = `/guides/${guide.id || guide.slug}`
  const showWishlist = canUseWishlist(user?.role)

  const save = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const res = await addToWishlist({
      token,
      itemType: 'guide',
      itemId: guide._id,
      isAuthenticated,
      role: user?.role,
    })
    if (res.ok) toast.success(res.message)
    else toast.info(res.message)
  }

  return (
    <Link
      to={detailTo}
      className="gd-card-media group flex h-full flex-col overflow-hidden p-gd-5 text-center"
    >
      <div className="relative mx-auto">
        <div className="h-28 w-28 overflow-hidden rounded-full border-4 border-brand-soft shadow-sm sm:h-32 sm:w-32">
          <AvatarImage
            src={guide.image}
            name={guide.name}
            className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
          />
        </div>

        <span className="pointer-events-none absolute -bottom-1 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full bg-ink px-2.5 py-1 text-[11px] font-bold text-white shadow-sm">
          {hasPublicRating(guide) ? (
            <>
              <Star className="h-3 w-3 fill-[#f5a623] text-[#f5a623]" />
              {publicRatingLabel(guide)}
            </>
          ) : (
            'New'
          )}
        </span>

        {showWishlist ? (
          <button
            type="button"
            aria-label="Save guide"
            onClick={save}
            className="absolute -right-1 top-0 z-10 flex h-8 w-8 items-center justify-center rounded-full border border-line bg-panel text-muted transition hover:text-brand"
          >
            <Heart className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="mt-gd-5 flex flex-1 flex-col">
        <h3 className="gd-h4 flex items-center justify-center gap-1.5 text-ink transition group-hover:text-brand">
          <span className="line-clamp-1">{guide.name}</span>
          {guide.verified && (
            <BadgeCheck className="h-4 w-4 shrink-0 text-brand" />
          )}
        </h3>
        <p className="gd-caption mt-1 font-semibold text-brand">{guide.title}</p>

        <div className="mt-gd-3 space-y-1.5 text-left">
          {guide.languages?.length ? (
          <p className="gd-caption flex items-start gap-1.5 text-muted">
            <Globe className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
            <span className="line-clamp-1">{guide.languages.join(', ')}</span>
          </p>
          ) : null}
          {guide.location ? (
          <p className="gd-caption flex items-start gap-1.5 text-muted">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
            <span className="line-clamp-1">{guide.location}</span>
          </p>
          ) : null}
          {Number(guide.experienceYears) > 0 ? (
          <p className="gd-caption flex items-start gap-1.5 text-muted">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
            {guide.experienceYears}+ Years Experience
          </p>
          ) : null}
        </div>

        <p className="gd-caption mt-gd-2 text-muted">
          {reviewCountOf(guide)
            ? `${reviewCountOf(guide)} review${reviewCountOf(guide) === 1 ? '' : 's'}`
            : 'No reviews yet'}
        </p>

        <span className="gd-btn gd-btn-outline mt-auto h-9 w-full text-[13px]">
          View Profile
        </span>
      </div>
    </Link>
  )
}
