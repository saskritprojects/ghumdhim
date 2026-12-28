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
    <div className="gd-ttrips">
      <header className="gd-guide-bookings-mast">
        <div>
          <span className="gd-guide-bookings-kicker">Travel ledger</span>
          <h1>My Trips</h1>
          <p>Draft, edit, and open your saved itineraries</p>
        </div>
        <div className="gd-guide-bookings-mast-actions">
          <Button to="/plan" size="sm">
            <Plus className="h-4 w-4" />
            Plan new trip
          </Button>
        </div>
      </header>

      <div className="gd-ttrips-toolbar">
        <div className="gd-ttrips-filters">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`gd-ttrips-filter ${filter === f.id ? 'is-on' : ''}`.trim()}
            >
              {f.label}
              {counts[f.id] != null ? (
                <span>{counts[f.id]}</span>
              ) : null}
            </button>
          ))}
        </div>

        <label className="gd-ttrips-search">
          <Search className="gd-ttrips-search-icon" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search trips"
          />
        </label>
      </div>

      {loading ? (
        <div className="gd-ttrips-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="gd-ttrips-skel" />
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
        <ul className="gd-ttrips-grid">
          {filtered.map((trip) => {
            const id = tripId(trip)
            const status = trip.status || 'draft'
            const image = tripImage(trip)
            const days = dayCount(trip)
            const isDraft = String(status).toLowerCase() === 'draft'
            return (
              <li key={id}>
                <article className="gd-ttrips-card">
                  <div className="gd-ttrips-media">
                    {image ? (
                      <img src={image} alt="" />
                    ) : (
                      <div className="gd-ttrips-media-fallback">
                        <Map className="h-8 w-8 opacity-50" />
                      </div>
                    )}
                    <div className="gd-ttrips-badge">
                      <StatusBadge status={status} />
                    </div>
                  </div>

                  <div className="gd-ttrips-body">
                    <h2 className="gd-ttrips-title">
                      {trip.title || trip.name || 'Untitled trip'}
                    </h2>
                    <p className="gd-ttrips-meta">
                      {tripPlace(trip)}
                      {formatUpdated(trip) ? ` · Updated ${formatUpdated(trip)}` : ''}
                    </p>

                    <div className="gd-ttrips-stats">
                      <span>
                        <CalendarDays className="h-3.5 w-3.5" />
                        {days || '—'} days
                      </span>
                      <span>
                        <Wallet className="h-3.5 w-3.5" />
                        NPR{' '}
                        {Number(
                          trip.estimatedCosts?.total || trip.prefs?.budget || 0
                        ).toLocaleString()}
                      </span>
                    </div>

                    {isDraft ? (
                      <p className="gd-ttrips-draft">
                        Draft — open to edit days, activities, and budget
                      </p>
                    ) : null}

                    <div className="gd-ttrips-actions">
                      <Link to={`/tourist/trips/${id}`} className="gd-ttrips-open">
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
                        className="gd-ttrips-delete"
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
        <p className="gd-ttrips-foot">
          Showing {filtered.length} of {trips.length} trips
          <button type="button" onClick={load}>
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
