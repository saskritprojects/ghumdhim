import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plane } from 'lucide-react'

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

function startOfDay(d) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

function sameDay(a, b) {
  if (!a || !b) return false
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function addMonths(date, n) {
  return new Date(date.getFullYear(), date.getMonth() + n, 1)
}

function daysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate()
}

function formatCardDate(date) {
  if (!date) return { main: 'Select date', day: '—' }
  return {
    main: date.toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
    day: date.toLocaleDateString(undefined, { weekday: 'long' }),
  }
}

/**
 * Trip date range picker — departure / return summary + month calendar.
 */
export default function DateRangeCalendar({
  startDate,
  endDate,
  onChange,
  minDate,
}) {
  const today = useMemo(() => startOfDay(new Date()), [])
  const min = useMemo(() => startOfDay(minDate || today), [minDate, today])
  const [view, setView] = useState(() => startOfDay(startDate || today))
  const [mode, setMode] = useState('month') // month | year

  const cells = useMemo(() => {
    const year = view.getFullYear()
    const month = view.getMonth()
    const firstDow = new Date(year, month, 1).getDay()
    const total = daysInMonth(year, month)
    const items = []
    for (let i = 0; i < firstDow; i += 1) items.push(null)
    for (let day = 1; day <= total; day += 1) {
      items.push(new Date(year, month, day))
    }
    while (items.length % 7 !== 0) items.push(null)
    return items
  }, [view])

  const tripDays =
    startDate && endDate
      ? Math.max(
          1,
          Math.round((startOfDay(endDate) - startOfDay(startDate)) / 86400000) +
            1
        )
      : 0

  const depart = formatCardDate(startDate)
  const ret = formatCardDate(endDate)

  const pick = (day) => {
    if (!day) return
    const d = startOfDay(day)
    if (d < min) return

    if (!startDate || (startDate && endDate)) {
      onChange({ startDate: d, endDate: null })
      return
    }

    if (d < startOfDay(startDate)) {
      onChange({ startDate: d, endDate: startOfDay(startDate) })
      return
    }
    onChange({ startDate, endDate: d })
  }

  const inRange = (day) => {
    if (!day || !startDate || !endDate) return false
    const t = startOfDay(day).getTime()
    return (
      t > startOfDay(startDate).getTime() && t < startOfDay(endDate).getTime()
    )
  }

  const goToday = () => {
    setView(startOfDay(today))
    setMode('month')
  }

  return (
    <div className="gd-plan-calendar">
      <div className="gd-plan-cal-summary">
        <div className="gd-plan-cal-card is-depart">
          <span className="gd-plan-cal-card-icon" aria-hidden="true">
            <Plane className="h-4 w-4" />
          </span>
          <div>
            <p className="gd-plan-cal-card-label">Departure</p>
            <p className="gd-plan-cal-card-date">{depart.main}</p>
            <p className="gd-plan-cal-card-day">{depart.day}</p>
          </div>
        </div>

        <div className="gd-plan-cal-bridge" aria-hidden="true">
          <i />
          <div className="gd-plan-cal-duration">
            <strong>
              {tripDays || '—'} {tripDays === 1 ? 'day' : 'days'}
            </strong>
            <span>Duration</span>
          </div>
          <i />
        </div>

        <div className="gd-plan-cal-card is-return">
          <span className="gd-plan-cal-card-icon" aria-hidden="true">
            <Plane className="h-4 w-4" />
          </span>
          <div>
            <p className="gd-plan-cal-card-label">Return</p>
            <p className="gd-plan-cal-card-date">{ret.main}</p>
            <p className="gd-plan-cal-card-day">{ret.day}</p>
          </div>
        </div>
      </div>

      <div className="gd-plan-cal-toolbar">
        <div className="gd-plan-cal-nav">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() =>
              setView((v) =>
                mode === 'year'
                  ? new Date(v.getFullYear() - 1, v.getMonth(), 1)
                  : addMonths(v, -1)
              )
            }
            className="gd-plan-cal-nav-btn"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <p className="gd-plan-cal-month">
            {mode === 'year'
              ? view.getFullYear()
              : `${MONTHS[view.getMonth()]} ${view.getFullYear()}`}
          </p>
          <button
            type="button"
            aria-label="Next month"
            onClick={() =>
              setView((v) =>
                mode === 'year'
                  ? new Date(v.getFullYear() + 1, v.getMonth(), 1)
                  : addMonths(v, 1)
              )
            }
            className="gd-plan-cal-nav-btn"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="gd-plan-cal-modes" role="group" aria-label="Calendar view">
          <button
            type="button"
            className={mode === 'today' ? 'is-on' : ''}
            onClick={goToday}
          >
            Today
          </button>
          <button
            type="button"
            className={mode === 'month' ? 'is-on' : ''}
            onClick={() => setMode('month')}
          >
            Month
          </button>
          <button
            type="button"
            className={mode === 'year' ? 'is-on' : ''}
            onClick={() => setMode('year')}
          >
            Year
          </button>
        </div>
      </div>

      {mode === 'year' ? (
        <div className="gd-plan-cal-years">
          {MONTHS.map((name, idx) => (
            <button
              key={name}
              type="button"
              className={`gd-plan-cal-year-month ${
                view.getMonth() === idx ? 'is-on' : ''
              }`}
              onClick={() => {
                setView(new Date(view.getFullYear(), idx, 1))
                setMode('month')
              }}
            >
              {name.slice(0, 3)}
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="gd-plan-cal-weekdays">
            {WEEKDAYS.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="gd-plan-cal-grid" role="grid">
            {cells.map((day, i) => {
              if (!day) {
                return <span key={`e-${i}`} className="gd-plan-day is-empty" />
              }
              const disabled = startOfDay(day) < min
              const isStart = sameDay(day, startDate)
              const isEnd = sameDay(day, endDate)
              const isToday = sameDay(day, today)
              const ranged = inRange(day)
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  disabled={disabled}
                  onClick={() => pick(day)}
                  className={[
                    'gd-plan-day',
                    disabled ? 'is-disabled' : '',
                    isStart ? 'is-start' : '',
                    isEnd ? 'is-end' : '',
                    ranged ? 'is-range' : '',
                    isToday ? 'is-today' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  <span className="gd-plan-day-num">{day.getDate()}</span>
                  {isStart ? <em>Start</em> : null}
                  {isEnd && !isStart ? <em>End</em> : null}
                </button>
              )
            })}
          </div>
        </>
      )}

      <ul className="gd-plan-cal-legend">
        <li>
          <i className="is-start" /> Start date
        </li>
        <li>
          <i className="is-range" /> In selected range
        </li>
        <li>
          <i className="is-end" /> End date
        </li>
        <li>
          <i className="is-off" /> Unavailable
        </li>
      </ul>
    </div>
  )
}

export function tripLengthDays(startDate, endDate) {
  if (!startDate || !endDate) return 0
  return Math.max(
    1,
    Math.round((startOfDay(endDate) - startOfDay(startDate)) / 86400000) + 1
  )
}

export function monthNameFromDate(date) {
  if (!date) return ''
  return date.toLocaleDateString(undefined, { month: 'long' })
}
