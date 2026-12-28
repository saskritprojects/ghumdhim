import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Heart,
  Trash2,
  Search,
  MapPin,
  Building2,
  UserRound,
  Sparkles,
  Package,
  ExternalLink,
  Star,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import {
  PageHeader,
  EmptyState,
} from '../../components/dashboard/DashPrimitives'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'

const FILTERS = [
  { id: 'all', label: 'All', icon: Heart },
  { id: 'destination', label: 'Destinations', icon: MapPin },
  { id: 'hotel', label: 'Hotels', icon: Building2 },
  { id: 'guide', label: 'Guides', icon: UserRound },
  { id: 'activity', label: 'Activities', icon: Sparkles },
  { id: 'package', label: 'Packages', icon: Package },
]

const BROWSE = {
  destination: { to: '/destinations', label: 'Browse destinations' },
  hotel: { to: '/hotels', label: 'Browse hotels' },
  guide: { to: '/guides', label: 'Browse guides' },
  activity: { to: '/activities', label: 'Browse activities' },
  package: { to: '/packages', label: 'Browse packages' },
  all: { to: '/destinations', label: 'Start exploring' },
}

function typeLabel(type) {
  if (type === 'destination') return 'Destination'
  if (type === 'hotel') return 'Hotel'
  if (type === 'guide') return 'Guide'
  if (type === 'activity') return 'Activity'
  if (type === 'package') return 'Package'
  return 'Saved'
}

function formatAdded(date) {
  if (!date) return ''
  try {
    return new Date(date).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

function TypeIcon({ type, className = 'h-5 w-5' }) {
  if (type === 'hotel') return <Building2 className={className} />
  if (type === 'guide') return <UserRound className={className} />
  if (type === 'activity') return <Sparkles className={className} />
  if (type === 'package') return <Package className={className} />
  return <MapPin className={className} />
}

export default function WishlistPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [clearing, setClearing] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)

  const load = async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/wishlist', { token })
    setItems(ok ? data?.items || [] : [])
    setLoading(false)
  }

  useEffect(() => {
    let cancelled = false
    async function run() {
      setLoading(true)
      const { ok, data } = await apiFetch('/api/wishlist', { token })
      if (!cancelled) {
        setItems(ok ? data?.items || [] : [])
        setLoading(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [token])

  const counts = useMemo(() => {
    const map = { all: items.length }
    for (const item of items) {
      const t = item.type || item.itemType || 'other'
      map[t] = (map[t] || 0) + 1
    }
    return map
  }, [items])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return items.filter((item) => {
      const type = item.type || item.itemType
      if (filter !== 'all' && type !== filter) return false
      if (!q) return true
      const hay = [
        item.name,
        item.title,
        item.subtitle,
        item.destination,
        item.location,
        type,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [items, filter, query])

  const remove = async (item) => {
    const id = item.id || item._id || item.itemId
    if (!id) return
    setBusyId(id)
    const prev = items
    setItems((list) =>
      list.filter((row) => (row.id || row._id || row.itemId) !== id)
    )
    const { ok, data } = await apiFetch(`/api/wishlist/${id}`, {
      method: 'DELETE',
      token,
    })
    setBusyId(null)
    if (!ok) {
      setItems(prev)
      toast.error(data?.message || 'Could not remove item')
      return
    }
    if (Array.isArray(data?.items)) setItems(data.items)
    toast.success('Removed from wishlist')
  }

  const clearAll = async () => {
    if (!items.length) return
    setClearing(true)
    const { ok, data } = await apiFetch('/api/wishlist/clear', {
      method: 'POST',
      token,
    })
    setClearing(false)
    if (!ok) {
      toast.error(data?.message || 'Could not clear wishlist')
      return
    }
    setItems([])
    toast.success('Wishlist cleared')
  }

  const browse = BROWSE[filter] || BROWSE.all

  return (
    <div className="gd-twish">
      <header className="gd-guide-bookings-mast">
        <div>
          <span className="gd-guide-bookings-kicker">Saved collection</span>
          <h1>Wishlist</h1>
          <p>Saved destinations, stays, guides, activities and packages</p>
        </div>
        <div className="gd-guide-bookings-mast-actions">
          {items.length > 0 ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setConfirmClear(true)}
              disabled={clearing}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {clearing ? 'Clearing…' : 'Clear all'}
            </Button>
          ) : (
            <Button to={browse.to} size="sm">
              {browse.label}
            </Button>
          )}
        </div>
      </header>

      <div className="gd-twish-toolbar">
        <div className="gd-twish-filters">
          {FILTERS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`gd-twish-filter ${filter === id ? 'is-on' : ''}`.trim()}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              <span>{counts[id] || 0}</span>
            </button>
          ))}
        </div>

        <label className="gd-twish-search">
          <Search className="gd-twish-search-icon" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved items"
          />
        </label>
      </div>

      {loading ? (
        <div className="gd-twish-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="gd-twish-skel" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={
            items.length === 0
              ? 'Your wishlist is empty'
              : 'No matches in this filter'
          }
          message={
            items.length === 0
              ? 'Tap the heart on destinations, hotels, guides, activities or packages to save them here.'
              : 'Try another category or clear your search.'
          }
        />
      ) : (
        <ul className="gd-twish-grid">
          {filtered.map((item) => {
            const id = item.id || item._id || item.itemId
            const type = item.type || item.itemType
            const href =
              item.url ||
              (type === 'hotel'
                ? `/hotels/${item.slug || item.itemId}`
                : type === 'guide'
                  ? `/guides/${item.slug || item.itemId}`
                  : type === 'activity'
                    ? `/activities/${item.slug || item.itemId}`
                    : type === 'package'
                      ? `/packages/${item.slug || item.itemId}`
                      : `/destinations/${item.slug || item.itemId}`)
            const unavailable = item.missing || !item.name || item.name === 'Unavailable item'

            return (
              <li key={id}>
                <article className="gd-twish-card">
                  <div className="gd-twish-media">
                    {item.image && !unavailable ? (
                      <img src={item.image} alt="" />
                    ) : (
                      <div className="gd-twish-fallback">
                        <TypeIcon type={type} className="h-8 w-8" />
                      </div>
                    )}
                    <span className="gd-twish-type">
                      <TypeIcon type={type} className="h-3 w-3 text-brand" />
                      {typeLabel(type)}
                    </span>
                    <button
                      type="button"
                      disabled={busyId === id}
                      onClick={() => remove(item)}
                      className="gd-twish-heart"
                      aria-label="Remove from wishlist"
                    >
                      <Heart className="h-4 w-4 fill-current" />
                    </button>
                  </div>

                  <div className="gd-twish-body">
                    <h2 className="gd-twish-title">
                      {unavailable ? 'Item no longer available' : item.name || item.title}
                    </h2>
                    <p className="gd-twish-sub">
                      {unavailable
                        ? 'This listing was removed. You can clear it from your wishlist.'
                        : item.subtitle || typeLabel(type)}
                    </p>

                    <div className="gd-twish-meta">
                      {item.rating != null && Number(item.rating) > 0 ? (
                        <span className="gd-twish-rating">
                          <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#f5a623]" />
                          {Number(item.rating).toFixed(1)}
                        </span>
                      ) : null}
                      {formatAdded(item.addedAt) ? (
                        <span>Saved {formatAdded(item.addedAt)}</span>
                      ) : null}
                    </div>

                    <div className="gd-twish-actions">
                      {!unavailable && href ? (
                        <Link to={href} className="gd-twish-view">
                          View
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        disabled={busyId === id}
                        onClick={() => remove(item)}
                        className="gd-twish-remove"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      )}

      {!loading && items.length > 0 ? (
        <div className="gd-twish-foot">
          <p>
            Showing {filtered.length} of {items.length} saved item
            {items.length === 1 ? '' : 's'}
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={load}>
              Refresh
            </button>
            <Link to={browse.to}>{browse.label}</Link>
          </div>
        </div>
      ) : null}

      {!loading && items.length === 0 ? (
        <div className="gd-twish-browse">
          {Object.entries(BROWSE)
            .filter(([key]) => key !== 'all')
            .map(([key, link]) => (
              <Button key={key} to={link.to} size="sm" variant="outline">
                {link.label}
              </Button>
            ))}
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmClear}
        title="Clear your entire wishlist?"
        message={`All ${items.length} saved item${items.length === 1 ? '' : 's'} will be removed. This cannot be undone.`}
        confirmLabel="Clear wishlist"
        loading={clearing}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          setConfirmClear(false)
          clearAll()
        }}
      />
    </div>
  )
}
