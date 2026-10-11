import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Map,
  Plus,
  Pencil,
  Trash2,
  CalendarDays,
  Wallet,
  Search,
  ArrowUpRight,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import {
  PageHeader,
  EmptyState,
  StatusBadge,
} from '../../components/dashboard/DashPrimitives'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Drafts' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
]

function tripId(trip) {
  return trip?.id || trip?._id
}

function dayCount(trip) {
  if (Array.isArray(trip?.days) && trip.days.length) return trip.days.length
  return trip?.prefs?.days || trip?.duration || trip?.dayCount || 0
}

function tripImage(trip) {
  const dest = trip?.destinations?.[0]
  return dest?.image || null
}

function tripPlace(trip) {
  const dest = trip?.destinations?.[0]
  return dest?.name || trip?.prefs?.startingLocation || 'Nepal'
}

function formatUpdated(trip) {
  const d = trip?.updatedAt || trip?.createdAt
  if (!d) return ''
  try {
    return new Date(d).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  } catch {
    return ''
  }
}

export default function MyTripsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [trips, setTrips] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState(null)
  const [pendingDelete, setPendingDelete] = useState(null)

  const load = async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/trips', { token })
    setTrips(
      ok
        ? data?.items || data?.trips || (Array.isArray(data) ? data : [])
        : []
    )
    setLoading(false)
  }

  useEffect(() => {
    let cancelled = false
    async function run() {
      setLoading(true)
      const { ok, data } = await apiFetch('/api/trips', { token })
      if (!cancelled) {
        setTrips(
          ok
            ? data?.items || data?.trips || (Array.isArray(data) ? data : [])
            : []
        )
        setLoading(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [token])

  const counts = useMemo(() => {
    const map = { all: trips.length }
    for (const t of trips) {
      const s = String(t.status || 'draft').toLowerCase()
      map[s] = (map[s] || 0) + 1
    }
    return map
  }, [trips])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return trips.filter((t) => {
      const status = String(t.status || 'draft').toLowerCase()
      if (filter !== 'all' && status !== filter) return false
      if (!q) return true
      const title = String(t.title || t.name || '').toLowerCase()
      const place = String(tripPlace(t)).toLowerCase()
      return title.includes(q) || place.includes(q)
    })
  }, [trips, filter, query])

  const removeTrip = async (trip) => {
    const id = tripId(trip)
    if (!id) return
    setBusyId(id)
    const { ok, data } = await apiFetch(`/api/trips/${id}`, {
      method: 'DELETE',
      token,
    })
    setBusyId(null)
    if (!ok) {
      toast.error(data?.message || 'Could not delete trip')
      return
    }
    setTrips((prev) => prev.filter((t) => tripId(t) !== id))
    toast.success('Trip deleted')
  }

  return (
    <div>
      <PageHeader
        title="My Trips"
        subtitle="Draft, edit, and open your saved itineraries"
        action={
          <Button to="/plan" size="sm">
            <Plus className="h-4 w-4" />
            Plan new trip
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-lg px-3 py-1.5 text-[12px] font-bold transition ${
                filter === f.id
                  ? 'bg-ink text-white'
                  : 'border border-line bg-white text-muted hover:text-ink'
              }`}
            >
              {f.label}
              {counts[f.id] != null ? (
                <span className="ml-1.5 opacity-70">{counts[f.id]}</span>
              ) : null}
            </button>
          ))}
        </div>

        <label className="relative block w-full sm:max-w-[240px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search trips"
            className="h-10 w-full rounded-xl border border-line bg-white pl-9 pr-3 text-[13px] outline-none focus:border-brand"
          />
        </label>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-40 animate-pulse rounded-2xl border border-line bg-white"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={trips.length === 0 ? 'No trips yet' : 'No trips in this filter'}
          message={
            trips.length === 0
              ? 'Use Plan Trip to generate an itinerary — drafts stay editable until you confirm.'
              : 'Try another status or clear search.'
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((trip) => {
            const id = tripId(trip)
            const status = trip.status || 'draft'
            const image = tripImage(trip)
            const days = dayCount(trip)
            const isDraft = String(status).toLowerCase() === 'draft'
            return (
              <li key={id}>
                <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:border-brand/35">
                  <div className="relative h-32 bg-[#e8eee9]">
                    {image ? (
                      <img
                        src={image}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-brand">
                        <Map className="h-8 w-8 opacity-50" />
                      </div>
                    )}
                    <div className="absolute left-3 top-3">
                      <StatusBadge status={status} />
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <h2 className="line-clamp-2 text-[15px] font-bold leading-snug text-ink">
                      {trip.title || trip.name || 'Untitled trip'}
                    </h2>
                    <p className="mt-1 text-[12px] text-muted">
                      {tripPlace(trip)}
                      {formatUpdated(trip) ? ` · Updated ${formatUpdated(trip)}` : ''}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-3 text-[12px] font-semibold text-ink">
                      <span className="inline-flex items-center gap-1 text-muted">
                        <CalendarDays className="h-3.5 w-3.5 text-brand" />
                        {days || '—'} days
                      </span>
                      <span className="inline-flex items-center gap-1 text-muted">
                        <Wallet className="h-3.5 w-3.5 text-brand" />
                        NPR{' '}
                        {Number(
                          trip.estimatedCosts?.total || trip.prefs?.budget || 0
                        ).toLocaleString()}
                      </span>
                    </div>

                    {isDraft ? (
                      <p className="mt-3 rounded-lg border border-dashed border-line bg-surface px-2.5 py-2 text-[11px] font-medium text-muted">
                        Draft — open to edit days, activities, and budget
                      </p>
                    ) : null}

                    <div className="mt-4 flex flex-wrap gap-2">
                      <Link
                        to={`/tourist/trips/${id}`}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand px-3 text-[12px] font-bold text-white transition hover:bg-brand-dark"
                      >
                        {isDraft ? (
                          <>
                            <Pencil className="h-3.5 w-3.5" />
                            Edit draft
                          </>
                        ) : (
                          <>
                            Open
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </>
                        )}
                      </Link>
                      <button
                        type="button"
                        disabled={busyId === id}
                        onClick={() => setPendingDelete(trip)}
                        className="inline-flex h-9 items-center justify-center rounded-lg border border-line px-2.5 text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                        aria-label="Delete trip"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </article>
              </li>
            )
          })}
        </ul>
      )}

      {!loading && trips.length > 0 ? (
        <p className="mt-4 text-center text-[12px] text-muted">
          Showing {filtered.length} of {trips.length} trips
          <button
            type="button"
            onClick={load}
            className="ml-2 font-semibold text-brand hover:underline"
          >
            Refresh
          </button>
        </p>
      ) : null}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this trip?"
        message={`“${pendingDelete?.title || 'This trip'}” and its itinerary will be permanently removed.`}
        confirmLabel="Delete trip"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          const trip = pendingDelete
          setPendingDelete(null)
          if (trip) removeTrip(trip)
        }}
      />
    </div>
  )
}
