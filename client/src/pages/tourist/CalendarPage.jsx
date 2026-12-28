import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'
import { apiFetch } from '../../utils/api'
import { bookingDisplayName } from '../../utils/bookingDisplayName'
import {
  adToBs,
  buildBsMonth,
  JSON_YEAR_MIN,
  JSON_YEAR_MAX,
} from '../../utils/bsCalendar'

const WEEKDAYS = [
  { en: 'Sun', np: 'आइत' },
  { en: 'Mon', np: 'सोम' },
  { en: 'Tue', np: 'मंगल' },
  { en: 'Wed', np: 'बुध' },
  { en: 'Thu', np: 'बिहि' },
  { en: 'Fri', np: 'शुक्र' },
  { en: 'Sat', np: 'शनि' },
]

const BS_MONTHS = [
  'Baisakh',
  'Jestha',
  'Ashadh',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
]

const BS_MONTHS_NP = [
  'बैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कार्तिक',
  'मंसिर',
  'पुष',
  'माघ',
  'फागुन',
  'चैत',
]

const WEEKDAY_LABEL = {
  sun: 'Sunday',
  mon: 'Monday',
  tue: 'Tuesday',
  wed: 'Wednesday',
  thu: 'Thursday',
  fri: 'Friday',
  sat: 'Saturday',
}

const FOCUSES = [
  { id: 'all', label: 'All' },
  { id: 'holifest', label: 'HoliFest' },
  { id: 'holiday', label: 'Holidays' },
  { id: 'festival', label: 'Festivals' },
  { id: 'special', label: 'Special' },
  { id: 'trip', label: 'Trips' },
  { id: 'booking', label: 'Bookings' },
]

const YEAR_OPTIONS = [JSON_YEAR_MIN, JSON_YEAR_MAX]

function pad(n) {
  return String(n).padStart(2, '0')
}

function todayIso() {
  const n = new Date()
  return `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`
}

function parseIso(value) {
  const raw = String(value || '').slice(0, 10)
  const [y, m, d] = raw.split('-').map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}

function toIso(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function uiLocale() {
  try {
    return localStorage.getItem('ghumdhim_lang') === 'ne' ? 'ne-NP' : undefined
  } catch {
    return undefined
  }
}

function fmtLong(iso) {
  const d = parseIso(iso)
  if (!d) return iso || ''
  return d.toLocaleDateString(uiLocale(), {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

function fmtShort(iso) {
  const d = parseIso(iso)
  if (!d) return iso || ''
  return d.toLocaleDateString(uiLocale(), { day: 'numeric', month: 'short' })
}

function eachIso(start, end) {
  const a = parseIso(start)
  if (!a) return []
  const b = parseIso(end) || a
  const out = []
  const cur = new Date(a)
  let guard = 0
  while (cur <= b && guard < 45) {
    out.push(toIso(cur))
    cur.setDate(cur.getDate() + 1)
    guard += 1
  }
  return out
}

function clampBs(year, month) {
  if (year < JSON_YEAR_MIN) return { year: JSON_YEAR_MIN, month: 1 }
  if (year > JSON_YEAR_MAX) return { year: JSON_YEAR_MAX, month: 12 }
  return { year, month }
}

function guessBs(date = new Date()) {
  const bs = adToBs(date) || { year: JSON_YEAR_MIN, month: 4 }
  return clampBs(bs.year, bs.month)
}

function shiftBs(year, month, delta) {
  let m = month + delta
  let y = year
  while (m < 1) {
    m += 12
    y -= 1
  }
  while (m > 12) {
    m -= 12
    y += 1
  }
  return clampBs(y, m)
}

function eventKind(e) {
  const t = String(e.type || '').toLowerCase()
  if (t === 'itinerary' || t === 'trip') return 'trip'
  if (t === 'holifest') return 'holifest'
  if (t === 'holiday' || t === 'festival' || t === 'event' || t === 'special') {
    if (t === 'special') return 'special'
    if (t === 'festival') return 'festival'
    if (t === 'event') return 'event'
    return 'holiday'
  }
  if (['hotel', 'guide', 'activity', 'package', 'booking'].includes(t)) {
    return 'booking'
  }
  return t || 'trip'
}

function eventHref(e) {
  if (e.tripId) return `/tourist/trips/${e.tripId}`
  if (e.bookingId) return '/tourist/bookings'
  return null
}

function eventKey(e, i) {
  return `${e.type}-${e.title}-${e.date}-${i}`
}

function dayEvent(day) {
  return String(day?.event || day?.festival || day?.holiFest || '').trim()
}

function isFestivalDay(day) {
  const name = dayEvent(day)
  if (!name) return false
  return Boolean(day?.holiday || !day?.specialDay)
}

function dayMarks(day) {
  const name = dayEvent(day)
  return {
    name,
    holiday: Boolean(day?.holiday),
    festival: isFestivalDay(day),
    holiFest: Boolean(name || day?.holiday || day?.specialDay),
    special: Boolean(day?.specialDay),
  }
}

function asItems(list) {
  if (!Array.isArray(list)) return []
  return list
    .map((item) =>
      typeof item === 'string'
        ? { name: item, adDate: null, holiday: false, specialDay: false }
        : item
    )
    .filter((item) => item?.name)
}

function dayMatchesFocus(day, dayEvents, focus) {
  const marks = dayMarks(day)
  if (focus === 'all') return true
  if (focus === 'trip') return dayEvents.some((e) => eventKind(e) === 'trip')
  if (focus === 'booking') return dayEvents.some((e) => eventKind(e) === 'booking')
  if (focus === 'holiday') return marks.holiday
  if (focus === 'festival') return marks.festival
  if (focus === 'holifest') return marks.holiFest
  if (focus === 'special') return marks.special
  if (focus === 'event') return Boolean(marks.name)
  return true
}

function mainCellEvent(day, dayEvents) {
  const marks = dayMarks(day)
  if (marks.name) return marks.name
  return dayEvents[0]?.title || null
}

function SideList({ title, items, className, onPick }) {
  return (
    <div className="gd-cal-card">
      <h2>{title}</h2>
      {items.length === 0 ? (
        <p className="gd-cal-muted">None this month.</p>
      ) : (
        <ul className="gd-cal-list">
          {items.map((h, i) => (
            <li
              key={`${title}-${h.name}-${h.adDate || i}`}
              className={className}
            >
              <button
                type="button"
                className="gd-cal-holi-btn"
                onClick={() => h.adDate && onPick(h.adDate)}
              >
                <strong>{h.name}</strong>
                <span>
                  {fmtShort(h.adDate) || h.bsDate || ''}
                  {h.tithi ? ` · ${h.tithi}` : ''}
                  {h.source === 'app' ? ' · listed festival' : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function CalendarPage() {
  const { token } = useAuth()
  useLanguage()
  const initial = guessBs()
  const [bsYear, setBsYear] = useState(initial.year)
  const [bsMonth, setBsMonth] = useState(initial.month)
  const [month, setMonth] = useState(() =>
    buildBsMonth(initial.year, initial.month)
  )
  const [monthError, setMonthError] = useState('')
  const [events, setEvents] = useState([])
  const [mongoFestivals, setMongoFestivals] = useState([])
  const [selectedAd, setSelectedAd] = useState(todayIso())
  const [focus, setFocus] = useState('all')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const local = buildBsMonth(bsYear, bsMonth)
    if (local) setMonth(local)
    let cancelled = false
    async function loadMonth() {
      setMonthError('')
      const { ok, data } = await apiFetch(
        `/api/calendar/month?year=${bsYear}&month=${bsMonth}`
      )
      if (cancelled) return
      if (ok && Array.isArray(data?.days) && data.days.length) {
        setMonth(data)
      } else if (!local) {
        setMonthError(data?.message || 'Could not load Nepali calendar')
      }
    }
    loadMonth()
    return () => {
      cancelled = true
    }
  }, [bsYear, bsMonth, reload])

  useEffect(() => {
    let cancelled = false
    async function loadEvents() {
      const [cal, bookings] = await Promise.all([
        apiFetch('/api/trips/calendar/events', { token }),
        apiFetch('/api/bookings', { token }),
      ])
      if (cancelled) return
      const list = []
      if (cal.ok) {
        for (const e of cal.data?.events || []) {
          list.push({
            type: e.type || 'itinerary',
            title: e.title,
            date: e.date,
            endDate: e.endDate,
            tripId: e.tripId,
          })
        }
      }
      if (bookings.ok) {
        const items =
          bookings.data?.items ||
          bookings.data?.bookings ||
          (Array.isArray(bookings.data) ? bookings.data : [])
        for (const b of items) {
          const date = b.checkIn || b.startDate || b.date
          if (!date) continue
          list.push({
            type: b.type || 'booking',
            title: bookingDisplayName(b),
            date,
            endDate: b.checkOut || b.endDate,
            status: b.status,
            bookingId: b._id || b.id,
          })
        }
      }
      setEvents(list)
    }
    loadEvents()
    return () => {
      cancelled = true
    }
  }, [token])

  const eventsByDay = useMemo(() => {
    const map = new Map()
    for (const e of events) {
      const kind = eventKind(e)
      if (focus !== 'all' && kind !== focus) continue
      if (['event', 'holiday', 'special', 'festival', 'holifest'].includes(focus)) continue
      for (const key of eachIso(e.date, e.endDate)) {
        if (!map.has(key)) map.set(key, [])
        map.get(key).push(e)
      }
    }
    return map
  }, [events, focus])

  const grid = useMemo(() => {
    const days = month?.days || []
    if (!days.length) return []
    const first = days[0]
    let lead = 0
    if (first.adDate) {
      const d = parseIso(first.adDate)
      lead = d ? d.getDay() : 0
    } else if (first.weekday) {
      lead = Math.max(0, Number(first.weekday))
    }
    return [...Array.from({ length: lead }, () => null), ...days]
  }, [month])

  const today = todayIso()
  const selectedDay =
    (month?.days || []).find((d) => d.adDate === selectedAd) ||
    (month?.days || []).find((d) => d.adDate === today) ||
    (month?.days || []).find((d) => d.adDate) ||
    null

  const selectedEvents = useMemo(() => {
    if (!selectedDay?.adDate) return []
    return [...(eventsByDay.get(selectedDay.adDate) || [])]
  }, [selectedDay, eventsByDay])

  // Keep the highlighted day inside the month on view.
  useEffect(() => {
    const days = month?.days || []
    if (!days.length) return
    if (days.some((d) => d.adDate === selectedAd)) return
    const fallback =
      days.find((d) => d.adDate === today)?.adDate ||
      days.find((d) => d.adDate)?.adDate
    if (fallback) setSelectedAd(fallback)
  }, [month, selectedAd, today])

  const observances = asItems(month?.observances || month?.holiFest || month?.holidays)
  const monthHolidays = asItems(month?.holidays).filter((h) => h.holiday || h.kind === 'holiday')
  const monthHoliFest = asItems(month?.holiFest?.length ? month.holiFest : observances)
  const jsonFestivals = asItems(month?.festivals)
  const adFirst = month?.days?.find((d) => d.adDate)?.adDate
  const adLast = [...(month?.days || [])].reverse().find((d) => d.adDate)?.adDate
  const monthName = month?.bsMonthName || BS_MONTHS[bsMonth - 1] || 'Month'
  const monthNp = BS_MONTHS_NP[bsMonth - 1] || ''
  const selectedMarks = dayMarks(selectedDay)
  const selectedEventName = selectedMarks.name

  useEffect(() => {
    if (!adFirst || !adLast) return undefined
    let cancelled = false
    async function loadFestivals() {
      const { ok, data } = await apiFetch(
        `/api/festivals?from=${adFirst}&to=${adLast}`
      )
      if (cancelled || !ok) return
      const items = (data?.items || []).filter(
        (item) => item?.source !== 'nepali-json' && !String(item?._id || '').startsWith('np-cal-')
      )
      setMongoFestivals(items)
    }
    loadFestivals()
    return () => {
      cancelled = true
    }
  }, [adFirst, adLast])

  const monthAgenda = useMemo(() => {
    const seen = new Set()
    const list = []
    for (const day of month?.days || []) {
      if (!day.adDate) continue
      for (const e of eventsByDay.get(day.adDate) || []) {
        const key = `${e.type}-${e.title}-${String(e.date).slice(0, 10)}`
        if (seen.has(key)) continue
        seen.add(key)
        list.push({ ...e, on: day.adDate })
      }
    }
    return list
  }, [month, eventsByDay])

  const monthFestivals = useMemo(() => {
    const seen = new Set()
    const list = []
    for (const item of jsonFestivals) {
      const key = `${item.name}-${item.adDate || ''}`
      if (seen.has(key)) continue
      seen.add(key)
      list.push(item)
    }
    for (const f of mongoFestivals) {
      const adDate = f.startDate ? String(f.startDate).slice(0, 10) : null
      const key = `${f.name}-${adDate || ''}`
      if (seen.has(key)) continue
      seen.add(key)
      list.push({
        name: f.name,
        adDate,
        tithi: '',
        holiday: false,
        specialDay: false,
        kind: 'festival',
        source: 'app',
      })
    }
    return list
  }, [jsonFestivals, mongoFestivals])

  const visibleHolidays = useMemo(() => {
    if (focus === 'trip' || focus === 'booking') return []
    if (focus === 'festival' || focus === 'special') return []
    if (focus === 'holifest') return monthHolidays
    return monthHolidays
  }, [focus, monthHolidays])

  const visibleHoliFest = useMemo(() => {
    if (focus === 'trip' || focus === 'booking') return []
    if (focus === 'holiday') return monthHoliFest.filter((h) => h.holiday)
    if (focus === 'festival') return monthHoliFest.filter((h) => !h.specialDay || h.holiday)
    if (focus === 'special') return monthHoliFest.filter((h) => h.specialDay)
    return monthHoliFest
  }, [focus, monthHoliFest])

  const visibleFestivals = useMemo(() => {
    if (focus === 'trip' || focus === 'booking') return []
    if (focus === 'holiday') return monthFestivals.filter((h) => h.holiday)
    if (focus === 'special') return monthFestivals.filter((h) => h.specialDay)
    return monthFestivals
  }, [focus, monthFestivals])

  const atStart = bsYear <= JSON_YEAR_MIN && bsMonth <= 1
  const atEnd = bsYear >= JSON_YEAR_MAX && bsMonth >= 12

  const go = (delta) => {
    const next = shiftBs(bsYear, bsMonth, delta)
    setBsYear(next.year)
    setBsMonth(next.month)
  }

  const goToday = () => {
    const g = guessBs()
    setBsYear(g.year)
    setBsMonth(g.month)
    setSelectedAd(todayIso())
  }

  return (
    <div className="gd-cal">
      <header className="gd-guide-bookings-mast">
        <div>
          <span className="gd-guide-bookings-kicker">
            {monthNp || 'Bikram Sambat'}
          </span>
          <h1>
            {monthName} {month?.bsYear || bsYear}
          </h1>
          <p>
            {adFirst && adLast
              ? `${fmtShort(adFirst)} – ${fmtShort(adLast)}`
              : 'Nepali dates, holidays, trips, and bookings'}
          </p>
        </div>
        <div className="gd-guide-bookings-mast-actions gd-cal-nav">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={atStart}
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <select
            value={bsYear}
            onChange={(e) => setBsYear(Number(e.target.value))}
            aria-label="Bikram Sambat year"
          >
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select
            value={bsMonth}
            onChange={(e) => setBsMonth(Number(e.target.value))}
            aria-label="Bikram Sambat month"
          >
            {BS_MONTHS.map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => go(1)}
            disabled={atEnd}
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <button type="button" className="gd-cal-today" onClick={goToday}>
            Today
          </button>
        </div>
      </header>

      <div className="gd-cal-toolbar">
        <div className="gd-cal-focus" role="tablist" aria-label="Show on calendar">
          {FOCUSES.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={focus === f.id}
              className={focus === f.id ? 'is-on' : ''}
              onClick={() => setFocus(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <ul className="gd-cal-legend">
          <li>
            <i className="is-holiday" /> Holiday
          </li>
          <li>
            <i className="is-holifest" /> HoliFest
          </li>
          <li>
            <i className="is-festival" /> Festival
          </li>
          <li>
            <i className="is-special" /> Special
          </li>
          <li>
            <i className="is-trip" /> Trip
          </li>
          <li>
            <i className="is-booking" /> Booking
          </li>
          <li>
            <i className="is-sat" /> Saturday
          </li>
        </ul>
      </div>

      <div className="gd-cal-layout">
        <div className="gd-cal-board">
          {monthError && !grid.length ? (
            <div className="gd-cal-fail">
              <p>{monthError}</p>
              <button
                type="button"
                className="gd-cal-today"
                onClick={() => setReload((n) => n + 1)}
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              <div className="gd-cal-weekdays">
                {WEEKDAYS.map((d, i) => (
                  <span key={d.en} className={i === 6 ? 'is-sat' : ''}>
                    <b>{d.np}</b>
                    {d.en}
                  </span>
                ))}
              </div>
              <div className="gd-cal-grid">
                {grid.map((day, i) => {
                  if (!day) {
                    return <span key={`e-${i}`} className="gd-cal-cell is-empty" />
                  }
                  const ad = day.adDate
                  const on = selectedAd ? ad === selectedAd : ad === today
                  const dayEvents = ad ? eventsByDay.get(ad) || [] : []
                  const marks = dayMarks(day)
                  const mainEvent = mainCellEvent(day, dayEvents)
                  const sat = i % 7 === 6
                  const dim = !dayMatchesFocus(day, dayEvents, focus)
                  return (
                    <button
                      key={day.bsDate || i}
                      type="button"
                      className={[
                        'gd-cal-cell',
                        on ? 'is-on' : '',
                        marks.holiday ? 'is-holiday' : '',
                        !marks.holiday && marks.festival ? 'is-festival' : '',
                        !marks.holiday && !marks.festival && marks.special
                          ? 'is-special'
                          : '',
                        ad === today ? 'is-today' : '',
                        sat ? 'is-sat' : '',
                        dim ? 'is-dim' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setSelectedAd(ad)}
                    >
                      <span className="gd-cal-num">
                        <b>{day.np || day.bsDay}</b>
                        <small>{day.en || day.englishDay || ad?.slice(8) || ''}</small>
                      </span>
                      {mainEvent ? (
                        <em className="gd-cal-cell-fest">{mainEvent}</em>
                      ) : null}
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </div>

        <aside className="gd-cal-side">
          <div className="gd-cal-card">
            <h2>This day</h2>
            {selectedDay ? (
              <>
                <p className="gd-cal-day-title">
                  {monthName} {selectedDay.np || selectedDay.bsDay}
                </p>
                <p className="gd-cal-muted">{fmtLong(selectedDay.adDate)}</p>
                <dl className="gd-cal-facts">
                  <div>
                    <dt>BS date</dt>
                    <dd>{selectedDay.bsDate}</dd>
                  </div>
                  <div>
                    <dt>AD date</dt>
                    <dd>{selectedDay.adDate || '—'}</dd>
                  </div>
                  <div>
                    <dt>np</dt>
                    <dd>{selectedDay.np || selectedDay.bsDay}</dd>
                  </div>
                  <div>
                    <dt>en</dt>
                    <dd>{selectedDay.en || selectedDay.englishDay || '—'}</dd>
                  </div>
                  <div>
                    <dt>day</dt>
                    <dd>
                      {selectedDay.weekdayName
                        ? `${WEEKDAY_LABEL[selectedDay.weekdayName] || selectedDay.weekdayName} (${selectedDay.weekdayName})`
                        : WEEKDAYS[selectedDay.weekday]?.en || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt>tithi</dt>
                    <dd>{selectedDay.tithi || '—'}</dd>
                  </div>
                  <div>
                    <dt>event</dt>
                    <dd>{selectedEventName || '—'}</dd>
                  </div>
                  <div>
                    <dt>specialday</dt>
                    <dd>{selectedMarks.special ? 'Yes' : 'No'}</dd>
                  </div>
                </dl>
                <div className="gd-cal-obs">
                  <div className="is-holiday">
                    <span>Holiday</span>
                    <strong>
                      {selectedMarks.holiday
                        ? selectedEventName || 'Public holiday'
                        : 'No'}
                    </strong>
                  </div>
                  <div className="is-holifest">
                    <span>HoliFest</span>
                    <strong>
                      {selectedMarks.holiFest
                        ? selectedEventName || selectedDay.holiFest || 'Yes'
                        : 'No'}
                    </strong>
                  </div>
                  <div className="is-festival">
                    <span>Festival</span>
                    <strong>
                      {selectedMarks.festival
                        ? selectedEventName || selectedDay.festival
                        : 'No'}
                    </strong>
                  </div>
                </div>
                {selectedEvents.length > 0 ? (
                  <ul className="gd-cal-list">
                    {selectedEvents.map((e, i) => {
                      const href = eventHref(e)
                      const inner = (
                        <>
                          <strong>{e.title}</strong>
                          <span>
                            {e.type}
                            {e.status ? ` · ${e.status}` : ''}
                            {e.endDate &&
                            String(e.endDate).slice(0, 10) !==
                              String(e.date).slice(0, 10)
                              ? ` · ${fmtShort(e.date)}–${fmtShort(e.endDate)}`
                              : ''}
                          </span>
                        </>
                      )
                      return (
                        <li key={eventKey(e, i)} className={`is-${eventKind(e)}`}>
                          {href ? <Link to={href}>{inner}</Link> : inner}
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="gd-cal-muted" style={{ marginTop: 10 }}>
                    Nothing planned on this date.
                  </p>
                )}
              </>
            ) : (
              <p className="gd-cal-muted">Select a day on the grid.</p>
            )}
          </div>

          <SideList
            title="Holidays"
            items={visibleHolidays}
            className="is-holiday"
            onPick={setSelectedAd}
          />
          <SideList
            title="HoliFest"
            items={visibleHoliFest}
            className="is-holifest"
            onPick={setSelectedAd}
          />
          <SideList
            title="Festivals"
            items={visibleFestivals}
            className="is-festival"
            onPick={setSelectedAd}
          />
          <div className="gd-cal-card">
            <h2>Marriage</h2>
            <p className="gd-cal-muted">
              {(month?.marriage || []).join(' · ') || 'No dates listed this month.'}
            </p>
          </div>
          <div className="gd-cal-card">
            <h2>Bratabandha</h2>
            <p className="gd-cal-muted">
              {(month?.bratabandha || []).join(' · ') || 'No dates listed this month.'}
            </p>
          </div>

          <div className="gd-cal-card">
            <h2>Trips & bookings</h2>
            {monthAgenda.length === 0 ? (
              <p className="gd-cal-muted">Nothing planned this month.</p>
            ) : (
              <ul className="gd-cal-list">
                {monthAgenda.map((e, i) => {
                  const href = eventHref(e)
                  const inner = (
                    <>
                      <strong>{e.title}</strong>
                      <span>
                        {fmtShort(e.on)} · {e.type}
                      </span>
                    </>
                  )
                  return (
                    <li key={eventKey(e, i)} className={`is-${eventKind(e)}`}>
                      {href ? (
                        <Link to={href}>{inner}</Link>
                      ) : (
                        <button
                          type="button"
                          className="gd-cal-holi-btn"
                          onClick={() => e.on && setSelectedAd(e.on)}
                        >
                          {inner}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
