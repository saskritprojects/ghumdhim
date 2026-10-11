import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const MAX_SPAN_DAYS = 90

function dayKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseDate(value) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  date.setHours(0, 0, 0, 0)
  return date
}

/** Maps every calendar day a festival covers to the festivals on that day. */
function buildFestivalMap(festivals) {
  const map = new Map()
  festivals.forEach((festival) => {
    const start = parseDate(festival.startDate)
    if (!start) return
    const end = parseDate(festival.endDate) || start
    const cursor = new Date(start)
    let guard = 0
    while (cursor <= end && guard < MAX_SPAN_DAYS) {
      const key = dayKey(cursor)
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(festival)
      cursor.setDate(cursor.getDate() + 1)
      guard += 1
    }
  })
  return map
}

function buildTripDayMap(days) {
  const map = new Map()
  days.forEach((day, index) => {
    const date = parseDate(day.date)
    if (!date) return
    map.set(dayKey(date), day.dayNumber || index + 1)
  })
  return map
}

export default function FestivalMiniCalendar({
  festivals = [],
  days = [],
  renderActions,
}) {
  const festivalMap = useMemo(() => buildFestivalMap(festivals), [festivals])
  const tripDayMap = useMemo(() => buildTripDayMap(days), [days])

  const today = useMemo(() => {
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    return now
  }, [])

  const anchor = useMemo(() => {
    const firstTripDate = days
      .map((day) => parseDate(day.date))
      .filter(Boolean)
      .sort((a, b) => a - b)[0]
    const firstFestivalDate = festivals
      .map((festival) => parseDate(festival.startDate))
      .filter(Boolean)
      .sort((a, b) => a - b)[0]
    const base = firstTripDate || firstFestivalDate || today
    return { year: base.getFullYear(), month: base.getMonth() }
  }, [days, festivals, today])

  const [view, setView] = useState(anchor)
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    setView(anchor)
  }, [anchor])

  const cells = useMemo(() => {
    const first = new Date(view.year, view.month, 1)
    const offset = first.getDay()
    const daysInMonth = new Date(view.year, view.month + 1, 0).getDate()
    const list = []
    for (let i = 0; i < offset; i += 1) list.push(null)
    for (let d = 1; d <= daysInMonth; d += 1) {
      const date = new Date(view.year, view.month, d)
      const key = dayKey(date)
      list.push({
        key,
        date,
        dayOfMonth: d,
        festivals: festivalMap.get(key) || [],
        tripDay: tripDayMap.get(key) || null,
        isToday: key === dayKey(today),
      })
    }
    return list
  }, [view, festivalMap, tripDayMap, today])

  const monthFestivalCount = useMemo(
    () => cells.filter((cell) => cell?.festivals.length).length,
    [cells]
  )

  const shiftMonth = (delta) => {
    setSelected(null)
    setView((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  }

  const selectedCell = selected
    ? cells.find((cell) => cell?.key === selected) || null
    : null

  const nextFestival = useMemo(() => {
    return festivals
      .map((festival) => ({ festival, date: parseDate(festival.startDate) }))
      .filter((entry) => entry.date && entry.date >= today)
      .sort((a, b) => a.date - b.date)[0]
  }, [festivals, today])

  const monthLabel = new Date(view.year, view.month, 1).toLocaleDateString(
    undefined,
    { month: 'long', year: 'numeric' }
  )

  return (
    <div className="gd-log-cal">
      <div className="gd-log-cal-head">
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label="Previous month"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <strong>{monthLabel}</strong>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          aria-label="Next month"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="gd-log-cal-week">
        {WEEKDAYS.map((label, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <span key={`${label}-${i}`}>{label}</span>
        ))}
      </div>

      <div className="gd-log-cal-grid">
        {cells.map((cell, index) =>
          cell ? (
            <button
              key={cell.key}
              type="button"
              onClick={() =>
                setSelected((prev) => (prev === cell.key ? null : cell.key))
              }
              className={[
                'gd-log-cal-day',
                cell.festivals.length ? 'has-fest' : '',
                cell.tripDay ? 'is-trip' : '',
                cell.isToday ? 'is-today' : '',
                selected === cell.key ? 'is-sel' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              title={
                cell.festivals.length
                  ? cell.festivals.map((f) => f.name).join(', ')
                  : cell.tripDay
                    ? `Day ${cell.tripDay}`
                    : undefined
              }
            >
              <span>{cell.dayOfMonth}</span>
              {cell.festivals.length ? <i aria-hidden="true" /> : null}
            </button>
          ) : (
            // eslint-disable-next-line react/no-array-index-key
            <span key={`pad-${index}`} className="gd-log-cal-pad" />
          )
        )}
      </div>

      <p className="gd-log-cal-legend">
        <span className="gd-log-cal-key has-fest" aria-hidden="true" />
        Festival
        <span className="gd-log-cal-key is-trip" aria-hidden="true" />
        Trip day
      </p>

      {selectedCell ? (
        selectedCell.festivals.length ? (
          <ul className="gd-log-cal-list">
            {selectedCell.festivals.map((festival) => (
              <li key={String(festival._id || festival.id || festival.name)}>
                <div>
                  <strong>{festival.name || 'Festival'}</strong>
                  {selectedCell.tripDay ? (
                    <em> · Day {selectedCell.tripDay}</em>
                  ) : null}
                </div>
                {renderActions ? renderActions(festival) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="gd-log-cal-note">
            {selectedCell.date.toLocaleDateString(undefined, {
              day: 'numeric',
              month: 'short',
            })}
            {selectedCell.tripDay
              ? ` · Day ${selectedCell.tripDay} — no festival`
              : ' — no festival on this date'}
          </p>
        )
      ) : (
        <p className="gd-log-cal-note">
          {monthFestivalCount
            ? `${monthFestivalCount} festival ${
                monthFestivalCount === 1 ? 'day' : 'days'
              } this month — tap a date.`
            : nextFestival
              ? `Next: ${nextFestival.festival.name} on ${nextFestival.date.toLocaleDateString(
                  undefined,
                  { day: 'numeric', month: 'short' }
                )}`
              : 'No festivals linked to this trip yet.'}
        </p>
      )}
    </div>
  )
}
