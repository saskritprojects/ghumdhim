import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarX2, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useLanguage } from '../../context/LanguageContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'Wed', 'Th', 'Fr', 'Sa']

function toKey(date) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function monthMatrix(year, month) {
  const first = new Date(year, month, 1)
  const start = new Date(year, month, 1 - first.getDay())
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  // Only render the weeks the month actually touches so the board stays short.
  const weeks = Math.ceil((first.getDay() + daysInMonth) / 7)
  return Array.from({ length: weeks * 7 }, (_, i) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    return {
      key: toKey(date),
      date,
      inMonth: date.getMonth() === month,
    }
  })
}

export default function GuideAvailabilityPage() {
  const { token } = useAuth()
  const { t, isNepali } = useLanguage()
  const toast = useToast()
  const dateLocale = isNepali ? 'ne-NP' : undefined
  const [dates, setDates] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const today = useMemo(() => new Date(), [])
  const todayKey = useMemo(() => toKey(today), [today])
  const [cursor, setCursor] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  )

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/guide/availability', { token })
    const list = ok
      ? data?.unavailableDates ||
        data?.items ||
        data?.dates ||
        data?.availability ||
        (Array.isArray(data) ? data : [])
      : []
    setDates(
      list
        .map((d) => (typeof d === 'string' ? d : d.date || d.startDate || String(d)))
        .filter(Boolean)
        .map((d) => String(d).slice(0, 10))
    )
    setLoading(false)
  }, [token])

  useEffect(() => {
    load()
  }, [load])

  const blocked = useMemo(() => new Set(dates), [dates])

  const persist = async (next, successMessage) => {
    const previous = dates
    setDates(next)
    setSaving(true)
    const { ok, data } = await apiFetch('/api/guide/availability', {
      method: 'PUT',
      token,
      body: { unavailableDates: next },
    })
    setSaving(false)
    if (!ok) {
      setDates(previous)
      toast.error(data?.message || t('Could not update availability'))
      return
    }
    if (successMessage) toast.success(t(successMessage))
  }

  const toggleDate = (key) => {
    if (blocked.has(key)) {
      persist(
        dates.filter((d) => d !== key),
        'Day opened for bookings'
      )
      return
    }
    persist([...dates, key].sort(), 'Day blocked')
  }

  const cells = useMemo(
    () => monthMatrix(cursor.getFullYear(), cursor.getMonth()),
    [cursor]
  )

  const monthLabel = cursor.toLocaleDateString(dateLocale, {
    month: 'long',
    year: 'numeric',
  })

  const upcoming = useMemo(
    () => dates.filter((d) => d >= todayKey).sort(),
    [dates, todayKey]
  )

  const blockedThisMonth = useMemo(
    () =>
      cells.filter((cell) => cell.inMonth && blocked.has(cell.key)).length,
    [cells, blocked]
  )

  const shiftMonth = (delta) =>
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1))

  return (
    <div className="gd-gav">
      <header className="gd-gav-mast">
        <div>
          <p className="gd-gav-eyebrow">{t('Availability')}</p>
          <h1>{t('Your booking calendar')}</h1>
          <p className="gd-gav-sub">
            {t(
              'Tap any day to block or reopen it. Blocked days cannot be booked by travellers.'
            )}
          </p>
        </div>
        <div className="gd-gav-counts">
          <div>
            <strong>{upcoming.length}</strong>
            <span>{t('Upcoming blocked')}</span>
          </div>
          <div>
            <strong>{blockedThisMonth}</strong>
            <span>{t('This month')}</span>
          </div>
        </div>
      </header>

      <div className="gd-gav-body">
        <section className="gd-gav-cal">
          <div className="gd-gav-cal-head">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label={t('Previous month')}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <h2>{monthLabel}</h2>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label={t('Next month')}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="gd-gav-today"
              onClick={() =>
                setCursor(new Date(today.getFullYear(), today.getMonth(), 1))
              }
            >
              {t('Today')}
            </button>
          </div>

          <div className="gd-gav-grid gd-gav-weekdays">
            {WEEKDAYS.map((d) => (
              <span key={d}>{t(d)}</span>
            ))}
          </div>

          <div className="gd-gav-grid">
            {cells.map((cell) => {
              const isBlocked = blocked.has(cell.key)
              const isPast = cell.key < todayKey
              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={loading || saving}
                  onClick={() => toggleDate(cell.key)}
                  className={[
                    'gd-gav-day',
                    cell.inMonth ? '' : 'is-out',
                    isBlocked ? 'is-blocked' : '',
                    cell.key === todayKey ? 'is-today' : '',
                    isPast ? 'is-past' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  title={
                    isBlocked
                      ? t('Blocked — tap to reopen')
                      : t('Open — tap to block')
                  }
                >
                  {cell.date.getDate()}
                </button>
              )
            })}
          </div>

          <div className="gd-gav-legend">
            <span>
              <i className="dot is-open" /> {t('Available')}
            </span>
            <span>
              <i className="dot is-blocked" /> {t('Blocked')}
            </span>
            <span>
              <i className="dot is-today" /> {t('Today')}
            </span>
          </div>
        </section>

        <aside className="gd-gav-side">
          <h2>{t('Blocked days')}</h2>
          {loading ? (
            <p className="gd-gav-note">{t('Loading…')}</p>
          ) : upcoming.length === 0 ? (
            <div className="gd-gav-empty">
              <CalendarX2 className="h-5 w-5" />
              <p>{t('No upcoming blocked days. You are fully available.')}</p>
            </div>
          ) : (
            <ul className="gd-gav-list">
              {upcoming.map((d) => (
                <li key={d}>
                  <span>
                    {new Date(`${d}T00:00:00`).toLocaleDateString(dateLocale, {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => toggleDate(d)}
                    aria-label={`${t('Reopen')} ${d}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {upcoming.length > 0 ? (
            <button
              type="button"
              className="gd-gav-clear"
              disabled={saving}
              onClick={() =>
                persist(
                  dates.filter((d) => d < todayKey),
                  'All upcoming days reopened'
                )
              }
            >
              {t('Reopen all upcoming days')}
            </button>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
