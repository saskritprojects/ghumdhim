import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export function toStayDayKey(value) {
  if (!value) return ''
  const raw = String(value)
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw
  if (/^\d{4}-\d{2}-\d{2}T/.test(raw)) {
    const d = new Date(raw)
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10)
  }
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function stayDayFromKey(key) {
  const [y, m, d] = String(key || '')
    .split('-')
    .map(Number)
  if (!y || !m || !d) return null
  return new Date(y, m - 1, d)
}

export function blockedStayKeys(dates = []) {
  return new Set((dates || []).map(toStayDayKey).filter(Boolean))
}

export function stayNights(checkIn, checkOut) {
  const start = stayDayFromKey(toStayDayKey(checkIn))
  const end = stayDayFromKey(toStayDayKey(checkOut))
  if (!start || !end || end <= start) return []
  const nights = []
  const cursor = new Date(start)
  while (cursor < end) {
    nights.push(toStayDayKey(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return nights
}

export function rangeHitsBlocked(checkIn, checkOut, blocked) {
  return stayNights(checkIn, checkOut).some((key) => blocked.has(key))
}

export function inclusiveDayKeys(startDate, endDate) {
  const start = stayDayFromKey(toStayDayKey(startDate))
  const end = stayDayFromKey(toStayDayKey(endDate || startDate))
  if (!start || !end || end < start) return []
  const keys = []
  const cursor = new Date(start)
  let guard = 0
  while (cursor <= end && guard < 366) {
    keys.push(toStayDayKey(cursor))
    cursor.setDate(cursor.getDate() + 1)
    guard += 1
  }
  return keys
}

export function rangeHitsBlockedInclusive(startDate, endDate, blocked) {
  return inclusiveDayKeys(startDate, endDate).some((key) => blocked.has(key))
}

function startOfLocalDay(date) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

export default function StayDateCalendar({
  value,
  onChange,
  minDate,
  blockedDates,
  disableBlocked = true,
  isDateDisabled,
  legendLabel = 'Blocked date',
}) {
  const blocked = blockedDates instanceof Set ? blockedDates : blockedStayKeys(blockedDates)
  const min = startOfLocalDay(minDate || new Date())
  const selected = stayDayFromKey(toStayDayKey(value))
  const [view, setView] = useState(() => selected || min)

  const cells = useMemo(() => {
    const year = view.getFullYear()
    const month = view.getMonth()
    const firstDow = new Date(year, month, 1).getDay()
    const total = new Date(year, month + 1, 0).getDate()
    const items = []
    for (let i = 0; i < firstDow; i += 1) items.push(null)
    for (let day = 1; day <= total; day += 1) {
      items.push(new Date(year, month, day))
    }
    while (items.length % 7 !== 0) items.push(null)
    return items
  }, [view])

  return (
    <div className="gd-staycal">
      <div className="gd-staycal-toolbar">
        <button
          type="button"
          className="gd-staycal-nav"
          aria-label="Previous month"
          onClick={() =>
            setView((v) => new Date(v.getFullYear(), v.getMonth() - 1, 1))
          }
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <p className="gd-staycal-month">
          {MONTHS[view.getMonth()]} {view.getFullYear()}
        </p>
        <button
          type="button"
          className="gd-staycal-nav"
          aria-label="Next month"
          onClick={() =>
            setView((v) => new Date(v.getFullYear(), v.getMonth() + 1, 1))
          }
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="gd-staycal-weekdays">
        {WEEKDAYS.map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>

      <div className="gd-staycal-grid" role="grid">
        {cells.map((day, i) => {
          if (!day) {
            return <span key={`e-${i}`} className="gd-staycal-day is-empty" />
          }
          const key = toStayDayKey(day)
          const blockedDay = blocked.has(key)
          const beforeMin = startOfLocalDay(day) < min
          const extraDisabled = Boolean(isDateDisabled?.(key, day))
          const disabled =
            beforeMin || extraDisabled || (disableBlocked && blockedDay)
          const isSelected = key === toStayDayKey(value)
          return (
            <button
              key={key}
              type="button"
              disabled={disabled}
              onClick={() => onChange?.(key)}
              className={[
                'gd-staycal-day',
                blockedDay ? 'is-blocked' : '',
                disabled ? 'is-disabled' : '',
                isSelected ? 'is-selected' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {day.getDate()}
            </button>
          )
        })}
      </div>

      <p className="gd-staycal-legend">
        <i />
        {legendLabel}
      </p>
    </div>
  )
}
