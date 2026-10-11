import { Link } from 'react-router-dom'
import { Heart, MapPin, Clock, Mountain, ArrowUpRight } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { addToWishlist, canUseWishlist } from '../../utils/wishlist'

export default function PackageCard({ pkg }) {
  const { token, isAuthenticated, user } = useAuth()
  const toast = useToast()
  const detailTo = `/packages/${pkg.id || pkg.slug}`
  const showWishlist = canUseWishlist(user?.role)

  const save = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    const res = await addToWishlist({
      token,
      itemType: 'package',
      itemId: pkg._id,
      isAuthenticated,
      role: user?.role,
    })
    if (res.ok) toast.success(res.message)
    else toast.info(res.message)
  }

  return (
    <Link to={detailTo} className="gd-pkg-row group">
      <div className="gd-pkg-row-media">
        <img src={pkg.image} alt={pkg.name} loading="lazy" />
        {pkg.badge ? (
          <span className="gd-pkg-row-badge">{pkg.badge}</span>
        ) : null}
        {showWishlist ? (
          <button
            type="button"
            aria-label="Save package"
            onClick={save}
            className="gd-pkg-wish"
          >
            <Heart className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div className="gd-pkg-row-body">
        <div className="gd-pkg-row-meta">
          <span>
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            {pkg.location}
          </span>
          <span>
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {pkg.durationLabel}
          </span>
          <span>
            <Mountain className="h-3.5 w-3.5" aria-hidden="true" />
            {pkg.difficulty}
          </span>
        </div>

        <h3 className="gd-pkg-row-title">{pkg.name}</h3>
        <p className="gd-pkg-row-desc">{pkg.description}</p>

        <div className="gd-pkg-row-foot">
          <p className="gd-pkg-price">
            NPR {Number(pkg.price || 0).toLocaleString()}
            <small>per person</small>
          </p>
          <span className="gd-pkg-open">
            Open itinerary
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  )
}
