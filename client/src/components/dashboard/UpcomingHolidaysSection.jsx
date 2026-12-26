import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar,
  CalendarDays,
  Sparkles,
  Clock,
  MapPin,
  ArrowRight,
} from 'lucide-react'
import { apiFetch } from '../../utils/api'

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=700&q=80'

export default function UpcomingHolidaysSection() {
  const [filter, setFilter] = useState('all')
  const [holidays, setHolidays] = useState([])
  const [meta, setMeta] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    async function fetchCalendarHolidays() {
      try {
        setLoading(true)
        setError('')
        const res = await apiFetch('/api/calendar/upcoming?limit=6')
        if (cancelled) return
        if (res?.ok && Array.isArray(res.data?.holidays)) {
          setHolidays(res.data.holidays)
          setMeta(res.data)
        } else {
          setHolidays([])
          setError(res?.data?.message || 'Could not load upcoming holidays.')
        }
      } catch {
        if (!cancelled) {
          setHolidays([])
          setError('Could not load upcoming holidays.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchCalendarHolidays()
    return () => {
      cancelled = true
    }
  }, [])

  const filteredHolidays = useMemo(() => {
    if (filter === 'major') {
      return holidays.filter((h) => h.category === 'major')
    }
    if (filter === 'long_weekend') {
      return holidays.filter((h) => h.isLongWeekend)
    }
    return holidays
  }, [filter, holidays])

  const spotlightHoliday = holidays[0]
  const bsYear = meta?.bsYear

  return (
    <section className="gd-tdash-holidays-section mt-5" aria-labelledby="upcoming-holidays-heading">
      <div className="gd-tdash-holidays-header">
        <div className="gd-tdash-holidays-title-col">
          <div className="gd-tdash-holidays-badge-strip">
            <span className="gd-tdash-holidays-pill">
              <CalendarDays className="h-3.5 w-3.5" />
              Nepal Calendar{bsYear ? ` (${bsYear} BS)` : ''}
            </span>
            <span className="gd-tdash-holidays-pulse">
              <span className="gd-tdash-holidays-pulse-dot" />
              Live Holiday Forecast
            </span>
          </div>
          <h2 id="upcoming-holidays-heading">Upcoming Holidays & Festivals</h2>
          <p>
            Dates come from the official Nepal calendar. Travel notes are generated from those live dates.
          </p>
        </div>

        <div className="gd-tdash-holidays-header-actions">
          <div className="gd-tdash-holidays-filter-group" role="tablist">
            <button
              type="button"
              className={`gd-tdash-filter-btn ${filter === 'all' ? 'is-active' : ''}`}
              onClick={() => setFilter('all')}
            >
              All Holidays
            </button>
            <button
              type="button"
              className={`gd-tdash-filter-btn ${filter === 'major' ? 'is-active' : ''}`}
              onClick={() => setFilter('major')}
            >
              Major Festivals
            </button>
            <button
              type="button"
              className={`gd-tdash-filter-btn ${filter === 'long_weekend' ? 'is-active' : ''}`}
              onClick={() => setFilter('long_weekend')}
            >
              Long Weekends
            </button>
          </div>

          <Link to="/tourist/calendar" className="gd-tdash-calendar-shortcut" title="View full Bikram Sambat calendar">
            <Calendar className="h-4 w-4" />
            <span>Full BS Calendar</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {loading ? (
        <p className="gd-tdash-weather-status">Loading upcoming holidays from the Nepal calendar…</p>
      ) : error ? (
        <p className="gd-tdash-weather-status">{error}</p>
      ) : holidays.length === 0 ? (
        <p className="gd-tdash-weather-status">No upcoming holidays found in the loaded calendar window.</p>
      ) : null}

      {spotlightHoliday && (
        <div className="gd-tdash-holiday-spotlight">
          <div className="gd-tdash-spotlight-visual">
            <img
              src={spotlightHoliday.image || FALLBACK_IMAGE}
              alt={spotlightHoliday.name}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_IMAGE
              }}
            />
            <div className="gd-tdash-spotlight-overlay" />
            <div className="gd-tdash-spotlight-visual-badge">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              <span>Next Upcoming Holiday</span>
            </div>
          </div>

          <div className="gd-tdash-spotlight-body">
            <div className="gd-tdash-spotlight-top-tags">
              <span className="gd-tdash-spotlight-countdown">
                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                {spotlightHoliday.daysLeft === 0
                  ? 'Happening today'
                  : `Starts in ${spotlightHoliday.daysLeft} days`}
              </span>
              <span className="gd-tdash-spotlight-tag" style={{ color: spotlightHoliday.badgeColor }}>
                {spotlightHoliday.badgeText}
              </span>
              <span className="gd-tdash-spotlight-bs">{spotlightHoliday.dateRangeBs}</span>
            </div>

            <div className="gd-tdash-spotlight-title-row">
              <h3>{spotlightHoliday.name}</h3>
              <span className="gd-tdash-spotlight-nepali">{spotlightHoliday.nepaliName}</span>
            </div>

            <p className="gd-tdash-spotlight-desc">{spotlightHoliday.description}</p>

            <div className="gd-tdash-spotlight-footer">
              {spotlightHoliday.topDestinations ? (
              <div className="gd-tdash-spotlight-dest">
                <MapPin className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                <span>
                  <strong>Ideal Destinations:</strong> {spotlightHoliday.topDestinations}
                </span>
              </div>
              ) : null}

              <div className="gd-tdash-spotlight-actions">
                <Link to={spotlightHoliday.planLink} className="gd-tdash-holiday-plan-btn">
                  <span>Plan trip for {String(spotlightHoliday.name).split(' ')[0]}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link to="/tourist/calendar" className="gd-tdash-holiday-dates-btn">
                  Check Dates
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="gd-tdash-holidays-grid">
        {filteredHolidays.map((holiday) => (
          <article key={holiday.id} className="gd-tdash-holiday-card">
            <div className="gd-tdash-holiday-card-img-wrap">
              <img
                src={holiday.image || FALLBACK_IMAGE}
                alt={holiday.name}
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_IMAGE
                }}
              />
              <div className="gd-tdash-holiday-card-gradient" />

              <div className="gd-tdash-card-badge-row">
                <span className="gd-tdash-card-tag">{holiday.tag}</span>
                <span className="gd-tdash-card-countdown">
                  {holiday.daysLeft === 0 ? 'Today' : `In ${holiday.daysLeft}d`}
                </span>
              </div>

              <div className="gd-tdash-card-img-date">
                <Calendar className="h-3 w-3 inline mr-1 text-emerald-400" />
                <span>{holiday.dateRangeAd}</span>
              </div>
            </div>

            <div className="gd-tdash-holiday-card-body">
              <div className="gd-tdash-card-meta-line">
                <span className="gd-tdash-card-bs-pill">{holiday.dateRangeBs}</span>
                <span
                  className="gd-tdash-card-dur-pill"
                  style={{
                    backgroundColor: `${holiday.badgeColor}18`,
                    color: holiday.badgeColor,
                    borderColor: `${holiday.badgeColor}33`,
                  }}
                >
                  {holiday.badgeText}
                </span>
              </div>

              <h3 className="gd-tdash-card-title">{holiday.name}</h3>
              <p className="gd-tdash-card-nepali-title">{holiday.nepaliName}</p>

              <p className="gd-tdash-card-desc">{holiday.description}</p>

              {holiday.topDestinations ? (
              <div className="gd-tdash-card-dest-row">
                <MapPin className="h-3.5 w-3.5 text-emerald-600 flex-shrink-0" />
                <span title={holiday.topDestinations}>{holiday.topDestinations}</span>
              </div>
              ) : null}

              <div className="gd-tdash-card-cta-row">
                <Link to={holiday.planLink} className="gd-tdash-card-plan-cta">
                  Plan Trip
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/tourist/calendar"
                  className="gd-tdash-card-cal-cta"
                  title="View on calendar"
                >
                  <Calendar className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
