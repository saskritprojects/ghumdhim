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
    <div>
      <PageHeader
        title="Wishlist"
        subtitle="Saved destinations, stays, guides, activities and packages"
        action={
          items.length > 0 ? (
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
          )
        }
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-bold transition ${
                filter === id
                  ? 'bg-ink text-white'
                  : 'border border-line bg-white text-muted hover:text-ink'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              <span className="opacity-70">{counts[id] || 0}</span>
            </button>
          ))}
        </div>

        <label className="relative block w-full lg:max-w-[260px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved items"
            className="h-10 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-[13px] outline-none focus:border-brand"
          />
        </label>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-64 animate-pulse rounded-2xl border border-line bg-white"
            />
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
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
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
                <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:border-brand/35">
                  <div className="relative h-40 bg-[#e8eee9]">
                    {item.image && !unavailable ? (
                      <img
                        src={item.image}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-brand/50">
                        <TypeIcon type={type} className="h-8 w-8" />
                      </div>
                    )}
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-white/70 bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-ink">
                      <TypeIcon type={type} className="h-3 w-3 text-brand" />
                      {typeLabel(type)}
                    </span>
                    <button
                      type="button"
                      disabled={busyId === id}
                      onClick={() => remove(item)}
                      className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-white/95 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                      aria-label="Remove from wishlist"
                    >
                      <Heart className="h-4 w-4 fill-current" />
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <h2 className="line-clamp-2 text-[15px] font-bold leading-snug text-ink">
                      {unavailable ? 'Item no longer available' : item.name || item.title}
                    </h2>
                    <p className="mt-1 line-clamp-2 text-[12px] text-muted">
                      {unavailable
                        ? 'This listing was removed. You can clear it from your wishlist.'
                        : item.subtitle || typeLabel(type)}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-[12px] font-semibold text-muted">
                      {item.rating != null && Number(item.rating) > 0 ? (
                        <span className="inline-flex items-center gap-1 text-ink">
                          <Star className="h-3.5 w-3.5 fill-[#f5a623] text-[#f5a623]" />
                          {Number(item.rating).toFixed(1)}
                        </span>
                      ) : null}
                      {formatAdded(item.addedAt) ? (
                        <span>Saved {formatAdded(item.addedAt)}</span>
                      ) : null}
                    </div>

                    <div className="mt-4 flex gap-2">
                      {!unavailable && href ? (
                        <Link
                          to={href}
                          className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand px-3 text-[12px] font-bold text-white transition hover:bg-brand-dark"
                        >
                          View
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Link>
                      ) : null}
                      <button
                        type="button"
                        disabled={busyId === id}
                        onClick={() => remove(item)}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-line px-3 text-[12px] font-bold text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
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
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-[12px] text-muted">
          <p>
            Showing {filtered.length} of {items.length} saved item
            {items.length === 1 ? '' : 's'}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={load}
              className="font-semibold text-brand hover:underline"
            >
              Refresh
            </button>
            <Link to={browse.to} className="font-semibold text-brand hover:underline">
              {browse.label}
            </Link>
          </div>
        </div>
      ) : null}

      {!loading && items.length === 0 ? (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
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
