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

function formatHopDuration(km) {
  if (!(km > 0)) return 'same stop'
  let minutes
  if (km < 2.5) minutes = Math.max(8, Math.round((km / 4.5) * 60))
  else if (km < 20) minutes = Math.max(12, Math.round((km / 25) * 60 + 6))
  else minutes = Math.max(30, Math.round((km / 40) * 60))
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest ? `${hours}h ${rest}m` : `${hours}h`
}

function dayPlaceName(day) {
  return day?.destinationName || day?.destination?.name || ''
}

function dayItemsTotal(day) {
  return (day?.items || []).reduce(
    (sum, item) => sum + (Number(item.cost) || 0),
    0
  )
}

function withDayBudget(day) {
  return { ...day, dayBudget: Math.round(dayItemsTotal(day)) }
}

function estimateTransportCostNpr(km, travellers = 1) {
  if (!Number.isFinite(km) || km <= 0) return 0
  const people = Math.max(1, Number(travellers) || 1)
  const perPerson = km < 8 ? 400 : Math.max(500, Math.round(km * 12))
  return perPerson * people
}

function hydrateTripDays(trip) {
  const travellers = trip?.travellersCount || trip?.prefs?.travellers || 1
  const days = (trip?.days || []).map((d) => ({
    ...d,
    destinationName: dayPlaceName(d),
  }))
  const transportAlreadyPriced = days.some((day) =>
    (day.items || []).some(
      (item) =>
        (item.type === 'transport' || item.type === 'travel') &&
        Number(item.cost) > 0
    )
  )
  let prevPoint = null
  const nextDays = days.map((day) => {
    const items = (day.items || []).map((item) => {
      const next = { ...item }
      if (
        !transportAlreadyPriced &&
        (item.type === 'transport' || item.type === 'travel') &&
        !(Number(item.cost) > 0) &&
        prevPoint &&
        item.lat != null &&
        item.lng != null
      ) {
        next.cost = estimateTransportCostNpr(
          haversineKm(
            Number(prevPoint.lat),
            Number(prevPoint.lng),
            Number(item.lat),
            Number(item.lng)
          ),
          travellers
        )
      }
      if (item.lat != null && item.lng != null) {
        prevPoint = item
      }
      return next
    })
    return withDayBudget({ ...day, items })
  })
  return { ...trip, days: nextDays }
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
        const raw = data?.trip || data
        const t = raw ? hydrateTripDays(raw) : raw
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
          const hydrated = hydrateTripDays(cached)
          setTrip(hydrated)
          setTitle(hydrated?.title || '')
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

  const firstStop = useMemo(() => {
    for (const dayItem of days) {
      for (const item of dayItem.items || []) {
        if (item.lat != null && item.lng != null) {
          return item
        }
      }
    }
    return null
  }, [days])

  const transportHops = useMemo(() => {
    const hops = []
    const points = [...(day?.items || [])]
      .filter((item) => item.lat != null && item.lng != null)
      .sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')))
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i]
      const b = points[i + 1]
      const km = haversineKm(
        Number(a.lat),
        Number(a.lng),
        Number(b.lat),
        Number(b.lng)
      )
      if (!Number.isFinite(km) || km < 0.05) continue
      hops.push({
        from: a.title || 'Stop',
        to: b.title || 'Stop',
        km: Math.round(km * 10) / 10,
        duration: formatHopDuration(km),
      })
    }
    return hops
  }, [day])

  useEffect(() => {
    if (!trip || offlineMode) return undefined
    let cancelled = false
    async function loadMeta() {
      const dest = trip.destinations?.[0]
      const lat =
        firstStop?.lat ??
        dest?.latitude ??
        (typeof dest === 'object' ? dest.latitude : null)
      const lng =
        firstStop?.lng ??
        dest?.longitude ??
        (typeof dest === 'object' ? dest.longitude : null)

      const placeName =
        (typeof dest === 'object' ? dest.name : dest) ||
        firstStop?.location ||
        ''
      if ((lat != null && lng != null) || placeName) {
        const params = new URLSearchParams()
        if (lat != null && lng != null) {
          params.set('lat', String(lat))
          params.set('lng', String(lng))
        }
        if (placeName) params.set('place', String(placeName))
        const { ok, data } = await apiFetch(`/api/weather?${params}`)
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
  }, [trip, offlineMode, firstStop])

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
    if (temp != null && temp <= 8) addIfMissing('Warm layers')
    const rainChance = Number(weather.daily?.precipitation_probability_max?.[0])
    if (rainChance >= 50) addIfMissing('Rain jacket')
    for (const item of weather.packing || []) addIfMissing(item)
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
        return withDayBudget({ ...day, items })
      })
    )
  }

  const addItem = (dayIndex) => {
    updateDays((daysList) =>
      daysList.map((day, di) =>
        di === dayIndex
          ? withDayBudget({ ...day, items: [...(day.items || []), blankItem()] })
          : day
      )
    )
  }

  const removeItem = (dayIndex, itemIndex) => {
    updateDays((daysList) =>
      daysList.map((day, di) => {
        if (di !== dayIndex) return day
        return withDayBudget({
          ...day,
          items: (day.items || []).filter((_, j) => j !== itemIndex),
        })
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
    return (trip?.days || []).reduce((sum, day) => sum + dayItemsTotal(day), 0)
  }, [trip])

  const actualTotal = (trip?.actualExpenses || []).reduce(
    (s, e) => s + (Number(e.amount) || 0),
    0
  )

  const remainingBudget = useMemo(() => {
    const prefsBudget = Number(trip?.prefs?.budget ?? budget) || 0
    const estimated = computedTotal || Number(trip?.estimatedCosts?.total) || 0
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
    const nextDays = (trip.days || []).map((d, i) =>
      withDayBudget({
        ...d,
        notes: dayNotes[String(d.dayNumber ?? i)] ?? d.notes ?? '',
        items: (d.items || [])
          .map((item) => ({
            ...item,
            title: String(item.title || '').trim() || 'Untitled stop',
            cost: Number(item.cost) || 0,
          }))
          .filter((item) => item.title),
      })
    )

    const packingChecklist = packingItems
      .map((p) => ({
        item: String(p.item || '').trim(),
        checked: !!p.checked,
      }))
      .filter((p) => p.item)

    const costByType = nextDays.reduce(
      (acc, day) => {
        for (const item of day.items || []) {
          const amount = Number(item.cost) || 0
          if (item.type === 'hotel') acc.hotel += amount
          else if (item.type === 'activity') acc.activity += amount
          else if (item.type === 'transport' || item.type === 'travel') {
            acc.transport += amount
          } else if (item.type === 'food' || item.type === 'meal') {
            acc.food += amount
          } else if (item.type === 'guide') acc.guide += amount
        }
        return acc
      },
      { hotel: 0, guide: 0, activity: 0, transport: 0, food: 0 }
    )
    const estimatedCosts = {
      ...(trip.estimatedCosts || {}),
      ...costByType,
      total:
        nextDays.reduce((sum, day) => sum + dayItemsTotal(day), 0) ||
        Number(trip.estimatedCosts?.total) ||
        0,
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
    const nextTrip = data.trip ? hydrateTripDays(data.trip) : data.trip
    setTrip(nextTrip)
    setTitle(nextTrip?.title || '')
    const notes = {}
    ;(nextTrip?.days || []).forEach((d, i) => {
      notes[String(d.dayNumber ?? i)] = d.notes || ''
    })
    setDayNotes(notes)
    setActiveDay(0)
    cacheTripOffline(nextTrip)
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
        return withDayBudget({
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
        })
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
        return {
          key: String(day.dayNumber ?? i),
          label: `Day ${day.dayNumber || i + 1}`,
          amount: dayItemsTotal(day),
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
              }}
            >
              <b>{String(n).padStart(2, '0')}</b>
              <span>{dayPlaceName(d) || `Day ${n}`}</span>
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
              {day && !isEditable && dayPlaceName(day) ? (
                <p className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {dayPlaceName(day)}
                </p>
              ) : day && isEditable ? (
                <input
                  className="gd-log-place"
                  value={dayPlaceName(day)}
                  onChange={(e) =>
                    updateDayMeta(dayIndex, { destinationName: e.target.value })
                  }
                  placeholder="Place / area for this day"
                />
              ) : (
                <p>Open a day ticket, or add the first page.</p>
              )}
              {day &&
              (day.dayNumber || dayIndex + 1) === 1 &&
              trip?.prefs?.startingLocation ? (
                <p className="gd-log-start">
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Starting location:</span>
                  <span>{trip.prefs.startingLocation}</span>
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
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

          {!day ? (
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
                      <div className="grid gap-2">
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
                          value={item.location || ''}
                          onChange={(e) =>
                            updateItem(dayIndex, itemIndex, {
                              location: e.target.value,
                            })
                          }
                          placeholder="Location"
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
                        {item.location ? (
                          <small className="gd-log-stop-loc">{item.location}</small>
                        ) : null}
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
              <section className="gd-log-weather">
                <h3>Weather</h3>
                {weather ? (
                  <>
                    <strong className="gd-log-weather-temp">
                      {weather.current?.temperature_2m != null
                        ? `${weather.current.temperature_2m}°C`
                        : '—'}
                    </strong>
                    <p className="gd-log-weather-note">
                      {weather.suggestion || 'Check local conditions before travel.'}
                    </p>
                  </>
                ) : (
                  <p className="gd-log-weather-empty">No reading yet.</p>
                )}
              </section>

              <h3>Festivals</h3>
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
                <section className="gd-log-hops">
                  <h3>Hops</h3>
                  <ul className="gd-log-hops-list">
                    {transportHops.map((hop, i) => (
                      <li key={`${hop.from}-${hop.to}-${i}`} className="gd-log-hops-item">
                        <span className="gd-log-hops-route">
                          {hop.from} → {hop.to}
                        </span>
                        <em className="gd-log-hops-meta">
                          ~{hop.km} km · ~{hop.duration}
                        </em>
                      </li>
                    ))}
                  </ul>
                </section>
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
            <section className="gd-log-kit">
              <h3 className="gd-log-kit-title">Packing</h3>
              <ul className="gd-log-kit-list">
                {packingItems.length === 0 ? (
                  <li className="gd-log-kit-empty">No packing items yet</li>
                ) : (
                  packingItems.map((p, i) => (
                    <li key={`${p.item}-${i}`} className="gd-log-kit-item">
                      <label
                        className={`gd-log-kit-check ${p.checked ? 'is-done' : ''}`.trim()}
                      >
                        <input
                          className="gd-log-kit-box"
                          type="checkbox"
                          checked={!!p.checked}
                          onChange={() => togglePacking(i)}
                        />
                        <span>{p.item}</span>
                      </label>
                    </li>
                  ))
                )}
              </ul>
              <div className="gd-log-kit-add">
                <input
                  className="gd-log-kit-input"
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
                  <h3 className="gd-log-kit-title is-docs">Documents</h3>
                  <ul className="gd-log-kit-list">
                    {docs.map((d, i) => {
                      const label = d.item || d
                      const checked = typeof d === 'object' ? !!d.checked : false
                      return (
                        <li key={i} className="gd-log-kit-item">
                          <label className={`gd-log-kit-check ${checked ? 'is-done' : ''}`.trim()}>
                            <input
                              className="gd-log-kit-box"
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDoc(i)}
                            />
                            <span>{label}</span>
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                </>
              ) : null}
            </section>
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

