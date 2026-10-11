import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Download,
  RefreshCw,
  MapPin,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch, downloadAuthenticatedFile } from '../../utils/api'
import { cacheTripOffline, readTripOffline } from '../../utils/tripOffline'
import TripMap from '../../components/maps/TripMap'
import FestivalMiniCalendar from '../../components/trips/FestivalMiniCalendar'
import { EmptyState } from '../../components/dashboard/DashPrimitives'
import Select from '../../components/ui/Select'
import ConfirmDialog from '../../components/ui/ConfirmDialog'

const ITEM_TYPES = [
  'attraction',
  'activity',
  'hotel',
  'guide',
  'transport',
  'meal',
  'event',
  'free',
]

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function blankItem() {
  return {
    type: 'activity',
    title: '',
    startTime: '',
    endTime: '',
    location: '',
    cost: 0,
  }
}

export default function TripDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { token } = useAuth()
  const toast = useToast()
  const [trip, setTrip] = useState(null)
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [offlineMode, setOfflineMode] = useState(false)
  const [dayNotes, setDayNotes] = useState({})
  const [budget, setBudget] = useState('')
  const [packingItems, setPackingItems] = useState([])
  const [newPacking, setNewPacking] = useState('')
  const [expenseAmount, setExpenseAmount] = useState('')
  const [expenseNote, setExpenseNote] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [saving, setSaving] = useState(false)
  const [groupNotes, setGroupNotes] = useState('')
  const [travellersCount, setTravellersCount] = useState('1')
  const [weather, setWeather] = useState(null)
  const [festivals, setFestivals] = useState([])
  const [festivalDayPick, setFestivalDayPick] = useState({})
  const [mapDay, setMapDay] = useState('all')
  const [viewMode, setViewMode] = useState('list')
  const [dirty, setDirty] = useState(false)
  const [activeDay, setActiveDay] = useState(0)
  const [pouch, setPouch] = useState('field')

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      setOfflineMode(false)
      setDirty(false)
      const { ok, data } = await apiFetch(`/api/trips/${id}`, { token })
      if (cancelled) return
      if (ok) {
        const t = data?.trip || data
        setTrip(t)
        setTitle(t?.title || '')
        cacheTripOffline(t)
        setBudget(String(t?.prefs?.budget ?? t?.estimatedCosts?.total ?? ''))
        const checklist = t?.packingChecklist || []
        setPackingItems(
          checklist.map((c) =>
            typeof c === 'string'
              ? { item: c, checked: false }
              : { item: c.item, checked: !!c.checked }
          )
        )
        setGroupNotes(t?.groupNotes || '')
        setTravellersCount(
          String(t?.travellersCount || t?.prefs?.travellers || 1)
        )
        const notes = {}
        ;(t?.days || []).forEach((d, i) => {
          notes[String(d.dayNumber ?? i)] = d.notes || ''
        })
        setDayNotes(notes)
      } else {
        const cached = readTripOffline(id)
        if (cached) {
          setTrip(cached)
          setTitle(cached?.title || '')
          setOfflineMode(true)
          setBudget(
            String(cached?.prefs?.budget ?? cached?.estimatedCosts?.total ?? '')
          )
          setPackingItems(
            (cached?.packingChecklist || []).map((c) =>
              typeof c === 'string'
                ? { item: c, checked: false }
                : { item: c.item, checked: !!c.checked }
            )
          )
          setGroupNotes(cached?.groupNotes || '')
          setTravellersCount(
            String(cached?.travellersCount || cached?.prefs?.travellers || 1)
          )
          toast.info('Showing offline cached itinerary')
        } else {
          setTrip(null)
        }
      }
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id, token])

  const status = String(trip?.status || 'draft').toLowerCase()
  const isEditable =
    !offlineMode && (status === 'draft' || status === 'upcoming')

  const days = trip?.days || []
  const dayIndex = days.length ? Math.min(activeDay, days.length - 1) : 0
  const day = days[dayIndex]
  const dayKey = day ? String(day.dayNumber ?? dayIndex) : '0'

  const markers = useMemo(() => {
    const list = []
    days.forEach((day, i) => {
      const dayNumber = day.dayNumber || i + 1
      ;(day.items || []).forEach((item, j) => {
        if (item.lat != null && item.lng != null) {
          list.push({
            id: `${i}-${j}`,
            lat: item.lat,
            lng: item.lng,
            label: item.title || `Day ${dayNumber}`,
            dayNumber,
          })
        }
      })
    })
    return list
  }, [days])

  const filteredMarkers = useMemo(() => {
    if (mapDay == null || mapDay === 'all') return markers
    return markers.filter((m) => Number(m.dayNumber) === Number(mapDay))
  }, [markers, mapDay])

  const transportHops = useMemo(() => {
    const hops = []
    const points = filteredMarkers.length > 1 ? filteredMarkers : markers
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i]
      const b = points[i + 1]
      const km = haversineKm(
        Number(a.lat),
        Number(a.lng),
        Number(b.lat),
        Number(b.lng)
      )
      if (!Number.isFinite(km)) continue
      hops.push({
        from: a.label,
        to: b.label,
        km: Math.round(km * 10) / 10,
        hours: Math.round((km / 40) * 10) / 10,
      })
    }
    return hops
  }, [filteredMarkers, markers])

  useEffect(() => {
    if (!trip || offlineMode) return undefined
    let cancelled = false
    async function loadMeta() {
      const marker = markers[0]
      const dest = trip.destinations?.[0]
      const lat =
        marker?.lat ??
        dest?.latitude ??
        (typeof dest === 'object' ? dest.latitude : null)
      const lng =
        marker?.lng ??
        dest?.longitude ??
        (typeof dest === 'object' ? dest.longitude : null)

      if (lat != null && lng != null) {
        const { ok, data } = await apiFetch(
          `/api/weather?lat=${lat}&lng=${lng}`
        )
        if (!cancelled && ok) setWeather(data)
      }

      const destId =
        (typeof dest === 'object' ? dest._id || dest.id : dest) ||
        trip.days?.[0]?.destination
      const params = new URLSearchParams()
      if (destId && String(destId).match(/^[a-f\d]{24}$/i)) {
        params.set('destination', String(destId))
      }
      const { ok, data } = await apiFetch(`/api/festivals?${params}`)
      if (!cancelled && ok) setFestivals(data?.items || [])
    }
    loadMeta()
    return () => {
      cancelled = true
    }
  }, [trip, offlineMode, markers])

  useEffect(() => {
    if (!weather || offlineMode) return
    const temp = weather.current?.temperature_2m
    const addIfMissing = (label) => {
      setPackingItems((prev) => {
        if (prev.some((p) => p.item === label)) return prev
        return [...prev, { item: label, checked: false }]
      })
    }
    if (temp != null && temp >= 28) addIfMissing('Sunscreen & hat')
  }, [weather, offlineMode])

  const markDirty = () => setDirty(true)

  const updateDays = (updater) => {
    setTrip((prev) => {
      if (!prev) return prev
      const nextDays = updater(prev.days || [])
      return { ...prev, days: nextDays }
    })
    markDirty()
  }

  const updateItem = (dayIndex, itemIndex, patch) => {
    updateDays((daysList) =>
      daysList.map((day, di) => {
        if (di !== dayIndex) return day
        const items = [...(day.items || [])]
        items[itemIndex] = { ...items[itemIndex], ...patch }
        return { ...day, items }
      })
    )
  }

  const addItem = (dayIndex) => {
    updateDays((daysList) =>
      daysList.map((day, di) =>
        di === dayIndex
          ? { ...day, items: [...(day.items || []), blankItem()] }
          : day
      )
    )
  }

  const removeItem = (dayIndex, itemIndex) => {
    updateDays((daysList) =>
      daysList.map((day, di) => {
        if (di !== dayIndex) return day
        return {
          ...day,
          items: (day.items || []).filter((_, j) => j !== itemIndex),
        }
      })
    )
  }

  const addDay = () => {
    const nextIndex = (trip?.days || []).length
    updateDays((daysList) => {
      const nextNum =
        daysList.reduce((m, d) => Math.max(m, Number(d.dayNumber) || 0), 0) + 1
      return [
        ...daysList,
        {
          dayNumber: nextNum,
          destinationName: '',
          items: [blankItem()],
          notes: '',
          dayBudget: 0,
        },
      ]
    })
    setActiveDay(nextIndex)
    setViewMode('list')
  }

  const removeDay = (dayIndex) => {
    updateDays((daysList) =>
      daysList
        .filter((_, i) => i !== dayIndex)
        .map((d, i) => ({ ...d, dayNumber: i + 1 }))
    )
    setActiveDay((i) => {
      if (i > dayIndex) return i - 1
      if (i === dayIndex) return Math.max(0, i - 1)
      return i
    })
  }

  const updateDayMeta = (dayIndex, patch) => {
    updateDays((daysList) =>
      daysList.map((day, di) => (di === dayIndex ? { ...day, ...patch } : day))
    )
  }

  const computedTotal = useMemo(() => {
    return (trip?.days || []).reduce((sum, day) => {
      const itemsSum = (day.items || []).reduce(
        (s, item) => s + (Number(item.cost) || 0),
        0
      )
      return sum + (Number(day.dayBudget) || itemsSum)
    }, 0)
  }, [trip])

  const actualTotal = (trip?.actualExpenses || []).reduce(
    (s, e) => s + (Number(e.amount) || 0),
    0
  )

  const remainingBudget = useMemo(() => {
    const prefsBudget = Number(trip?.prefs?.budget ?? budget) || 0
    const estimated = Number(trip?.estimatedCosts?.total) || computedTotal || 0
    if (!prefsBudget) return null
    return prefsBudget - estimated
  }, [trip, budget, computedTotal])

  const festivalList = trip?.festivals?.length ? trip.festivals : festivals

  const saveTrip = async (extra = {}) => {
    if (offlineMode) {
      toast.error('Reconnect to save changes to the server')
      return
    }
    setSaving(true)
    const nextDays = (trip.days || []).map((d, i) => ({
      ...d,
      notes: dayNotes[String(d.dayNumber ?? i)] ?? d.notes ?? '',
      items: (d.items || [])
        .map((item) => ({
          ...item,
          title: String(item.title || '').trim() || 'Untitled stop',
          cost: Number(item.cost) || 0,
        }))
        .filter((item) => item.title),
    }))

    const packingChecklist = packingItems
      .map((p) => ({
        item: String(p.item || '').trim(),
        checked: !!p.checked,
      }))
      .filter((p) => p.item)

    const estimatedCosts = {
      ...(trip.estimatedCosts || {}),
      total: computedTotal || Number(trip.estimatedCosts?.total) || 0,
    }

    const { ok, data } = await apiFetch(`/api/trips/${id}`, {
      method: 'PATCH',
      token,
      body: {
        title: title.trim() || trip.title,
        days: nextDays,
        packingChecklist,
        documentChecklist: trip.documentChecklist || [],
        groupNotes,
        travellersCount: Number(travellersCount) || 1,
        prefs: {
          ...(trip.prefs || {}),
          budget: Number(budget) || trip.prefs?.budget || 0,
          travellers: Number(travellersCount) || 1,
        },
        estimatedCosts,
        cacheOffline: true,
        ...extra,
      },
    })
    setSaving(false)
    if (!ok) {
      toast.error(data?.message || 'Could not save trip')
      return false
    }
    const next = data.trip || data
    setTrip(next)
    setTitle(next.title || title)
    cacheTripOffline(next)
    setDirty(false)
    toast.success(extra.status ? `Trip marked ${extra.status}` : 'Trip saved')
    return true
  }

  const confirmTrip = async () => {
    const ok = await saveTrip({ status: 'upcoming' })
    if (ok) toast.success('Draft confirmed as upcoming')
  }

  const regenerate = async (mode) => {
    if (offlineMode) {
      toast.error('Reconnect to regenerate')
      return
    }
    const { ok, data } = await apiFetch(`/api/trips/${id}/regenerate`, {
      method: 'POST',
      token,
      body: { mode },
    })
    if (!ok) {
      toast.error(data?.message || 'Regenerate failed')
      return
    }
    setTrip(data.trip)
    setTitle(data.trip?.title || '')
    cacheTripOffline(data.trip)
    setDirty(false)
    toast.success(data.message || 'Itinerary regenerated')
  }

  const addFestivalToDay = (festival) => {
    if (!isEditable) {
      toast.info('Only drafts and upcoming trips can be edited')
      return
    }
    const key = String(festival._id || festival.id || festival.name)
    const pick = Number(festivalDayPick[key] || days[0]?.dayNumber || 1)
    updateDays((daysList) =>
      daysList.map((d, i) => {
        const dayNumber = d.dayNumber || i + 1
        if (Number(dayNumber) !== pick) return d
        return {
          ...d,
          items: [
            ...(d.items || []),
            {
              type: 'event',
              title: festival.name || 'Festival',
              startTime: '',
              cost: 0,
            },
          ],
        }
      })
    )
    toast.success(`Added to day ${pick} — save to keep it`)
  }

  const downloadTripSummary = async () => {
    if (offlineMode) {
      toast.error('Reconnect to download the latest trip PDF')
      return
    }
    try {
      await downloadAuthenticatedFile(`/api/trips/${id}/summary.pdf`, {
        token,
        filename: `${String(title || trip.title || 'trip').replace(
          /[^a-z0-9_-]+/gi,
          '-'
        )}.pdf`,
      })
    } catch (err) {
      toast.error(err.message || 'Could not download trip PDF')
    }
  }

  const addExpense = async () => {
    if (offlineMode) {
      toast.error('Reconnect to add expenses')
      return
    }
    const amount = Number(expenseAmount)
    if (!amount) {
      toast.error('Enter an amount')
      return
    }
    const { ok, data } = await apiFetch(`/api/trips/${id}/expenses`, {
      method: 'POST',
      token,
      body: {
        amount,
        category: 'other',
        note: expenseNote,
        date: new Date().toISOString(),
      },
    })
    if (!ok) {
      toast.error(data?.message || 'Could not add expense')
      return
    }
    setTrip(data.trip)
    cacheTripOffline(data.trip)
    setExpenseAmount('')
    setExpenseNote('')
    toast.success('Expense recorded')
  }

  const deleteTrip = async () => {
    const { ok, data } = await apiFetch(`/api/trips/${id}`, {
      method: 'DELETE',
      token,
    })
    if (!ok) {
      toast.error(data?.message || 'Could not delete')
      return
    }
    toast.success('Trip deleted')
    navigate('/tourist/trips')
  }

  const toggleDoc = (index) => {
    setTrip((prev) => {
      if (!prev) return prev
      const docs = [...(prev.documentChecklist || [])]
      const cur = docs[index]
      if (!cur) return prev
      docs[index] = {
        ...(typeof cur === 'object' ? cur : { item: cur }),
        checked: !(typeof cur === 'object' ? cur.checked : false),
      }
      return { ...prev, documentChecklist: docs }
    })
    markDirty()
  }

  const togglePacking = (index) => {
    setPackingItems((prev) =>
      prev.map((p, i) => (i === index ? { ...p, checked: !p.checked } : p))
    )
    markDirty()
  }

  const addPackingItem = () => {
    const item = newPacking.trim()
    if (!item) return
    setPackingItems((prev) => [...prev, { item, checked: false }])
    setNewPacking('')
    markDirty()
  }

  const dayBudgets = useMemo(
    () =>
      (trip?.days || []).map((day, i) => {
        const fromItems = (day.items || []).reduce(
          (s, item) => s + (Number(item.cost) || 0),
          0
        )
        return {
          key: String(day.dayNumber ?? i),
          label: `Day ${day.dayNumber || i + 1}`,
          amount: Number(day.dayBudget) || fromItems,
        }
      }),
    [trip]
  )

  const docs = trip?.documentChecklist || []
  const estNpr = Number(computedTotal || trip?.estimatedCosts?.total || 0)
  const overBudget =
    trip?.prefs?.budget > 0 && estNpr > trip.prefs.budget

  if (loading) {
    return <p className="gd-log-empty">Opening logbook…</p>
  }

  if (!trip) {
    return (
      <EmptyState
        title="Trip not found"
        message="It may have been deleted, or you need to reconnect."
      />
    )
  }

  return (
    <div className="gd-log">
      <header className="gd-log-mast">
        <Link to="/tourist/trips" className="gd-log-back">
          <ArrowLeft className="h-4 w-4" />
          My trips
        </Link>
        <div className="gd-log-mast-row">
          <div className="gd-log-title">
            <span className="gd-log-kicker">Field logbook</span>
            {isEditable ? (
              <input
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value)
                  markDirty()
                }}
                placeholder="Trip title"
              />
            ) : (
              <h1>{trip.title || 'Trip details'}</h1>
            )}
            <div className="gd-log-meta">
              <span className="gd-log-stamp">{status}</span>
              {offlineMode ? (
                <span className="gd-log-stamp is-warn">offline copy</span>
              ) : null}
              {dirty ? (
                <span className="gd-log-stamp is-warn">unsaved</span>
              ) : null}
              <span>
                {days.length || '—'} days · NPR {estNpr.toLocaleString()}
              </span>
            </div>
          </div>
          <div className="gd-log-actions">
            <button type="button" className="gd-log-btn-ghost" onClick={downloadTripSummary}>
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </button>
            {isEditable ? (
              <>
                <button
                  type="button"
                  className="gd-log-btn-ghost"
                  onClick={() => regenerate('budget')}
                  disabled={offlineMode}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Cheaper regen
                </button>
                <button
                  type="button"
                  className="gd-log-btn"
                  onClick={() => saveTrip()}
                  disabled={saving}
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving…' : 'Save'}
                </button>
                {status === 'draft' ? (
                  <button
                    type="button"
                    className="gd-log-btn-ghost"
                    onClick={confirmTrip}
                    disabled={saving}
                  >
                    Confirm trip
                  </button>
                ) : null}
              </>
            ) : (
              <button
                type="button"
                className="gd-log-btn"
                onClick={() => saveTrip()}
                disabled={saving || offlineMode}
              >
                {saving ? 'Saving…' : 'Save notes'}
              </button>
            )}
            <button
              type="button"
              className="gd-log-btn-danger"
              onClick={() => setConfirmDelete(true)}
              aria-label="Delete trip"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {isEditable ? (
        <p className="gd-log-banner">
          Editing is on. Change this day’s stops, then save. Confirm when the plan is ready.
        </p>
      ) : null}
      {overBudget ? (
        <p className="gd-log-banner is-alert">
          Budget warning: estimate exceeds NPR{' '}
          {Number(trip.prefs.budget).toLocaleString()}.
        </p>
      ) : null}

      <div className="gd-log-film" role="tablist" aria-label="Trip days">
        {days.map((d, i) => {
          const n = d.dayNumber || i + 1
          return (
            <button
              key={d._id || n}
              type="button"
              role="tab"
              aria-selected={i === dayIndex}
              className={`gd-log-ticket ${i === dayIndex ? 'is-on' : ''}`.trim()}
              onClick={() => {
                setActiveDay(i)
                setMapDay(n)
              }}
            >
              <b>{String(n).padStart(2, '0')}</b>
              <span>{d.destinationName || `Day ${n}`}</span>
            </button>
          )
        })}
        {isEditable ? (
          <button type="button" className="gd-log-ticket gd-log-ticket-add" onClick={addDay}>
            <b>+</b>
            <span>Add day</span>
          </button>
        ) : null}
      </div>

      <div className="gd-log-stage">
        <section className="gd-log-sheet">
          <div className="gd-log-sheet-head">
            <div>
              <h2>
                {day
                  ? `Day ${day.dayNumber || dayIndex + 1}`
                  : 'No days yet'}
              </h2>
              {day && !isEditable && day.destinationName ? (
                <p className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {day.destinationName}
                </p>
              ) : day && isEditable ? (
                <input
                  className="gd-log-place"
                  value={day.destinationName || ''}
                  onChange={(e) =>
                    updateDayMeta(dayIndex, { destinationName: e.target.value })
                  }
                  placeholder="Place / area for this day"
                />
              ) : (
                <p>Open a day ticket, or add the first page.</p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="gd-log-toggle">
                <button
                  type="button"
                  className={viewMode === 'list' ? 'is-on' : ''}
                  onClick={() => setViewMode('list')}
                >
                  Page
                </button>
                <button
                  type="button"
                  className={viewMode === 'map' ? 'is-on' : ''}
                  onClick={() => {
                    setViewMode('map')
                    if (day) setMapDay(day.dayNumber || dayIndex + 1)
                  }}
                >
                  Map
                </button>
              </div>
              {isEditable && day ? (
                <button
                  type="button"
                  className="gd-log-icon"
                  onClick={() => removeDay(dayIndex)}
                  aria-label="Remove day"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ) : null}
            </div>
          </div>

          {viewMode === 'map' ? (
            <div>
              <div className="gd-log-inline" style={{ marginBottom: 10 }}>
                <button
                  type="button"
                  className={`gd-log-ticket ${mapDay === 'all' ? 'is-on' : ''}`.trim()}
                  onClick={() => setMapDay('all')}
                >
                  <b>All</b>
                  <span>Route</span>
                </button>
                {days.map((d, i) => {
                  const n = d.dayNumber || i + 1
                  return (
                    <button
                      key={n}
                      type="button"
                      className={`gd-log-ticket ${
                        Number(mapDay) === Number(n) ? 'is-on' : ''
                      }`.trim()}
                      onClick={() => setMapDay(n)}
                    >
                      <b>{String(n).padStart(2, '0')}</b>
                      <span>Pins</span>
                    </button>
                  )
                })}
              </div>
              <TripMap
                markers={filteredMarkers}
                showRoute
                showUserLocation
                className="gd-log-map h-80 w-full"
              />
            </div>
          ) : !day ? (
            <div className="gd-log-empty">
              <p>This logbook has no days yet.</p>
              {isEditable ? (
                <button type="button" className="gd-log-add" onClick={addDay}>
                  <Plus className="h-3.5 w-3.5" />
                  Add first day
                </button>
              ) : null}
            </div>
          ) : (
            <>
              {isEditable ? (
                <ul className="gd-log-stops">
                  {(day.items || []).map((item, itemIndex) => (
                    <li
                      key={item._id || `${dayIndex}-${itemIndex}`}
                      className="gd-log-stop"
                    >
                      <input
                        type="time"
                        value={item.startTime || ''}
                        onChange={(e) =>
                          updateItem(dayIndex, itemIndex, {
                            startTime: e.target.value,
                          })
                        }
                      />
                      <div className="grid gap-2 sm:grid-cols-[110px_1fr]">
                        <Select
                          value={item.type || 'activity'}
                          onChange={(e) =>
                            updateItem(dayIndex, itemIndex, {
                              type: e.target.value,
                            })
                          }
                          className="gd-select-sm"
                        >
                          {ITEM_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </Select>
                        <input
                          value={item.title || ''}
                          onChange={(e) =>
                            updateItem(dayIndex, itemIndex, {
                              title: e.target.value,
                            })
                          }
                          placeholder="Stop title"
                        />
                      </div>
                      <input
                        type="number"
                        min="0"
                        value={item.cost ?? 0}
                        onChange={(e) =>
                          updateItem(dayIndex, itemIndex, {
                            cost: Number(e.target.value) || 0,
                          })
                        }
                        aria-label="Cost NPR"
                      />
                      <button
                        type="button"
                        className="gd-log-icon"
                        onClick={() => removeItem(dayIndex, itemIndex)}
                        aria-label="Remove stop"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="gd-log-stops">
                  {(day.items || []).map((item, itemIndex) => (
                    <li
                      key={item._id || `${dayIndex}-${itemIndex}`}
                      className="gd-log-stop-read"
                    >
                      <time>{item.startTime || '—'}</time>
                      <div>
                        <em>{item.type || 'stop'}</em>
                        <div>{item.title}</div>
                      </div>
                      <span>
                        {item.cost
                          ? `NPR ${Number(item.cost).toLocaleString()}`
                          : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {isEditable ? (
                <button
                  type="button"
                  className="gd-log-add"
                  onClick={() => addItem(dayIndex)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add stop
                </button>
              ) : null}

              <textarea
                className="gd-log-notes"
                rows={3}
                placeholder="Notes for this day"
                value={dayNotes[dayKey] ?? ''}
                onChange={(e) => {
                  setDayNotes((prev) => ({
                    ...prev,
                    [dayKey]: e.target.value,
                  }))
                  markDirty()
                }}
                disabled={offlineMode}
              />
            </>
          )}
        </section>

        <aside className="gd-log-pouch">
          <div className="gd-log-tabs">
            {[
              ['field', 'Field'],
              ['spend', 'Spend'],
              ['kit', 'Kit'],
              ['crew', 'Crew'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={pouch === id ? 'is-on' : ''}
                onClick={() => setPouch(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {pouch === 'field' ? (
            <>
              <h3>Weather</h3>
              {weather ? (
                <>
                  <p>
                    {weather.current?.temperature_2m != null
                      ? `${weather.current.temperature_2m}°C`
                      : '—'}
                  </p>
                  <p style={{ color: 'var(--log-muted)', marginTop: 4 }}>
                    {weather.suggestion || 'Check local conditions before travel.'}
                  </p>
                </>
              ) : (
                <p style={{ color: 'var(--log-muted)' }}>No reading yet.</p>
              )}

              <h3 style={{ marginTop: 18 }}>Festivals</h3>
              <FestivalMiniCalendar
                festivals={festivalList}
                days={days}
                renderActions={
                  isEditable && days.length > 0
                    ? (festival) => {
                        const fKey = String(
                          festival._id || festival.id || festival.name
                        )
                        return (
                          <div className="gd-log-inline">
                            <select
                              value={
                                festivalDayPick[fKey] ??
                                String(days[0]?.dayNumber || 1)
                              }
                              onChange={(e) =>
                                setFestivalDayPick((prev) => ({
                                  ...prev,
                                  [fKey]: e.target.value,
                                }))
                              }
                            >
                              {days.map((d, i) => {
                                const n = d.dayNumber || i + 1
                                return (
                                  <option key={n} value={n}>
                                    Day {n}
                                  </option>
                                )
                              })}
                            </select>
                            <button
                              type="button"
                              className="gd-log-btn"
                              style={{ height: 36 }}
                              onClick={() => addFestivalToDay(festival)}
                            >
                              Add
                            </button>
                          </div>
                        )
                      }
                    : null
                }
              />

              {transportHops.length > 0 ? (
                <>
                  <h3 style={{ marginTop: 18 }}>Hops</h3>
                  <ul>
                    {transportHops.map((hop, i) => (
                      <li key={`${hop.from}-${hop.to}-${i}`}>
                        {hop.from} → {hop.to}: ~{hop.km} km · ~{hop.hours}h
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}

              {viewMode === 'list' ? (
                <div style={{ marginTop: 18 }}>
                  <h3>Map</h3>
                  <TripMap
                    markers={filteredMarkers}
                    showRoute
                    showUserLocation
                    className="gd-log-map h-44 w-full"
                  />
                </div>
              ) : null}
            </>
          ) : null}

          {pouch === 'spend' ? (
            <>
              <h3>Daily budget</h3>
              {dayBudgets.length === 0 ? (
                <p style={{ color: 'var(--log-muted)' }}>No days yet</p>
              ) : (
                dayBudgets.map((d) => (
                  <div key={d.key} className="gd-log-row">
                    <span>{d.label}</span>
                    <strong>NPR {d.amount.toLocaleString()}</strong>
                  </div>
                ))
              )}
              <p style={{ marginTop: 12, color: 'var(--log-muted)' }}>
                From itinerary: NPR {computedTotal.toLocaleString()} · Spent: NPR{' '}
                {actualTotal.toLocaleString()}
              </p>
              {remainingBudget != null ? (
                <p style={{ marginTop: 6 }}>
                  Remaining:{' '}
                  <strong>
                    NPR {remainingBudget.toLocaleString()}
                  </strong>
                </p>
              ) : null}
              <label className="gd-log-field">
                <span>Trip budget (NPR)</span>
                <input
                  type="number"
                  min="0"
                  value={budget}
                  onChange={(e) => {
                    setBudget(e.target.value)
                    markDirty()
                  }}
                />
              </label>
              <div className="gd-log-inline">
                <input
                  type="number"
                  placeholder="Expense"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                />
                <input
                  placeholder="Note"
                  value={expenseNote}
                  onChange={(e) => setExpenseNote(e.target.value)}
                />
                <button type="button" className="gd-log-btn" onClick={addExpense}>
                  Add
                </button>
              </div>
            </>
          ) : null}

          {pouch === 'kit' ? (
            <>
              <h3>Packing</h3>
              <ul>
                {packingItems.length === 0 ? (
                  <li style={{ color: 'var(--log-muted)' }}>No packing items yet</li>
                ) : (
                  packingItems.map((p, i) => (
                    <li key={`${p.item}-${i}`}>
                      <label
                        className={`gd-log-check ${p.checked ? 'is-done' : ''}`.trim()}
                      >
                        <input
                          type="checkbox"
                          checked={!!p.checked}
                          onChange={() => togglePacking(i)}
                        />
                        {p.item}
                      </label>
                    </li>
                  ))
                )}
              </ul>
              <div className="gd-log-inline">
                <input
                  value={newPacking}
                  onChange={(e) => setNewPacking(e.target.value)}
                  placeholder="Add item"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addPackingItem()
                    }
                  }}
                />
                <button type="button" className="gd-log-btn" onClick={addPackingItem}>
                  Add
                </button>
              </div>
              {docs.length > 0 ? (
                <>
                  <h3 style={{ marginTop: 18 }}>Documents</h3>
                  <ul>
                    {docs.map((d, i) => {
                      const label = d.item || d
                      const checked = typeof d === 'object' ? !!d.checked : false
                      return (
                        <li key={i}>
                          <label className="gd-log-check">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDoc(i)}
                            />
                            {label}
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                </>
              ) : null}
            </>
          ) : null}

          {pouch === 'crew' ? (
            <>
              <h3>Travellers</h3>
              <label className="gd-log-field">
                <span>Party size</span>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={travellersCount}
                  onChange={(e) => {
                    setTravellersCount(e.target.value)
                    markDirty()
                  }}
                  disabled={!isEditable && offlineMode}
                />
              </label>
              <label className="gd-log-field">
                <span>Shared notes</span>
                <textarea
                  rows={4}
                  value={groupNotes}
                  onChange={(e) => {
                    setGroupNotes(e.target.value)
                    markDirty()
                  }}
                  placeholder="Meetup point, dietary needs…"
                />
              </label>
            </>
          ) : null}
        </aside>
      </div>

      <div className="gd-log-dock">
        <span>
          {dirty ? 'Unsaved edits on this logbook.' : 'Logbook in sync.'}{' '}
          <strong>NPR {estNpr.toLocaleString()}</strong>
        </span>
        {isEditable ? (
          <button
            type="button"
            className="gd-log-btn"
            onClick={() => saveTrip()}
            disabled={saving}
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : 'Save itinerary'}
          </button>
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this trip?"
        message="The trip and its full itinerary will be permanently removed."
        confirmLabel="Delete trip"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false)
          deleteTrip()
        }}
      />
    </div>
  )
}

