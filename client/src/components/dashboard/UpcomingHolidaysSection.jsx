import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  Calendar,
  CalendarDays,
  Sparkles,
  Clock,
  MapPin,
  ArrowRight,
  ChevronRight,
  Compass,
  Gift,
  Sun,
  Flame,
} from 'lucide-react'
import { apiFetch } from '../../utils/api'

// Curated list of upcoming Nepal holidays & festivals with rich travel context
const DEFAULT_HOLIDAYS = [
  {
    id: 'dashain-2083',
    name: 'Dashain (Bijaya Dashami)',
    nepaliName: 'बडा दशैं (विजया दशमी)',
    dateRangeAd: 'Oct 17 – Oct 22, 2026',
    dateRangeBs: '१ – ६ कात्तिक २०८३',
    daysCount: 5,
    daysLeft: 6,
    category: 'major',
    isLongWeekend: true,
    tag: 'National Holiday',
    badgeText: '5-Day Long Weekend',
    badgeColor: '#2f6b4f',
    description:
      'Nepal’s grandest celebration under crystal-clear autumn skies. Kite-flying, traditional bamboo swings (ping), and scenic road trips.',
    topDestinations: 'Pokhara & Annapurna, Kathmandu Valley, Bandipur',
    image:
      'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=700&q=80',
    planLink: '/plan?festival=dashain',
  },
  {
    id: 'tihar-2083',
    name: 'Tihar & Deepawali (Bhai Tika)',
    nepaliName: 'यमपञ्चक / तिहार (दीपावली)',
    dateRangeAd: 'Nov 7 – Nov 11, 2026',
    dateRangeBs: '२१ – २५ कात्तिक २०८३',
    daysCount: 5,
    daysLeft: 27,
    category: 'major',
    isLongWeekend: true,
    tag: 'Festival of Lights',
    badgeText: '5-Day Festival',
    badgeColor: '#d97706',
    description:
      'Cities sparkle with thousands of oil lamps, colorful floral rangolis, festive Selroti feasts, and lively Deusi-Bhailo singing traditions.',
    topDestinations: 'Lakeside Pokhara, Bhaktapur, Kathmandu Durbar Square',
    image:
      'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=700&q=80',
    planLink: '/plan?festival=tihar',
  },
  {
    id: 'chhath-2083',
    name: 'Chhath Parva (Sun Festival)',
    nepaliName: 'छठ पर्व (सूर्य षष्ठी)',
    dateRangeAd: 'Nov 15, 2026',
    dateRangeBs: '३० कात्तिक २०८३',
    daysCount: 1,
    daysLeft: 35,
    category: 'major',
    isLongWeekend: false,
    tag: 'Cultural Heritage',
    badgeText: 'Public Holiday',
    badgeColor: '#dc2626',
    description:
      'Spiritual evening and dawn prayers offered to the Sun God along riverbanks and illuminated pond ghats, accompanied by traditional Thekua.',
    topDestinations: 'Janakpurdham, Ranipokhari (Kathmandu), Birgunj',
    image:
      'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=700&q=80',
    planLink: '/plan?festival=chhath',
  },
]

export default function UpcomingHolidaysSection() {
  const [filter, setFilter] = useState('all') // 'all' | 'major' | 'long_weekend'
  const [holidays, setHolidays] = useState(DEFAULT_HOLIDAYS)
  const [loading, setLoading] = useState(false)

  // Fetch live upcoming holidays from Nepal calendar API
  useEffect(() => {
    let cancelled = false
    async function fetchCalendarHolidays() {
      try {
        setLoading(true)
        const res = await apiFetch('/api/calendar/holidays')
        if (cancelled) return
        if (res?.ok && Array.isArray(res.data?.holidays) && res.data.holidays.length > 0) {
          // Keep rich curated items as base and update dynamic metadata if matched
          setHolidays((prev) =>
            prev.map((item) => {
              const matched = res.data.holidays.find((h) =>
                h.name && (h.name.includes(item.nepaliName.split(' ')[0]) || item.name.toLowerCase().includes(h.name.toLowerCase()))
              )
              if (matched) {
                return {
                  ...item,
                  tithi: matched.tithi || item.tithi,
                }
              }
              return item
            })
          )
        }
      } catch {
        // Fall back gracefully to curated holidays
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

  // Top highlight holiday (the nearest one)
  const spotlightHoliday = holidays[0]

  return (
    <section className="gd-tdash-holidays-section mt-5" aria-labelledby="upcoming-holidays-heading">
      {/* Section Header */}
      <div className="gd-tdash-holidays-header">
        <div className="gd-tdash-holidays-title-col">
          <div className="gd-tdash-holidays-badge-strip">
            <span className="gd-tdash-holidays-pill">
              <CalendarDays className="h-3.5 w-3.5" />
              Nepal Calendar (२०८३ BS)
            </span>
            <span className="gd-tdash-holidays-pulse">
              <span className="gd-tdash-holidays-pulse-dot" />
              Live Holiday Forecast
            </span>
          </div>
          <h2 id="upcoming-holidays-heading">Upcoming Holidays & Festivals</h2>
          <p>
            Official Nepal public holidays, seasonal festivals, and long weekends — the best times to travel.
          </p>
        </div>

        <div className="gd-tdash-holidays-header-actions">
          {/* Filter Pills */}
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

          {/* Full Calendar Link */}
          <Link to="/tourist/calendar" className="gd-tdash-calendar-shortcut" title="View full Bikram Sambat calendar">
            <Calendar className="h-4 w-4" />
            <span>Full BS Calendar</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Spotlight Next Upcoming Holiday Banner */}
      {spotlightHoliday && (
        <div className="gd-tdash-holiday-spotlight">
          <div className="gd-tdash-spotlight-visual">
            <img
              src={spotlightHoliday.image}
              alt={spotlightHoliday.name}
              onError={(e) => {
                e.currentTarget.src =
                  'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=700&q=80'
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
                Starts in {spotlightHoliday.daysLeft} days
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
              <div className="gd-tdash-spotlight-dest">
                <MapPin className="h-4 w-4 text-emerald-600 flex-shrink-0" />
                <span>
                  <strong>Ideal Destinations:</strong> {spotlightHoliday.topDestinations}
                </span>
              </div>

              <div className="gd-tdash-spotlight-actions">
                <Link to={spotlightHoliday.planLink} className="gd-tdash-holiday-plan-btn">
                  <span>Plan trip for {spotlightHoliday.name.split(' ')[0]}</span>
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

      {/* Grid of Upcoming Holidays */}
      <div className="gd-tdash-holidays-grid">
        {filteredHolidays.map((holiday) => (
          <article key={holiday.id} className="gd-tdash-holiday-card">
            {/* Card Thumbnail */}
            <div className="gd-tdash-holiday-card-img-wrap">
              <img
                src={holiday.image}
                alt={holiday.name}
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.src =
                    'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=600&q=80'
                }}
              />
              <div className="gd-tdash-holiday-card-gradient" />
              
              {/* Floating Status Badge */}
              <div className="gd-tdash-card-badge-row">
                <span className="gd-tdash-card-tag">{holiday.tag}</span>
                <span className="gd-tdash-card-countdown">
                  In {holiday.daysLeft}d
                </span>
              </div>

              {/* Date banner at bottom of image */}
              <div className="gd-tdash-card-img-date">
                <Calendar className="h-3 w-3 inline mr-1 text-emerald-400" />
                <span>{holiday.dateRangeAd}</span>
              </div>
            </div>

            {/* Card Content */}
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

              <div className="gd-tdash-card-dest-row">
                <MapPin className="h-3.5 w-3.5 text-emerald-600 flex-shrink-0" />
                <span title={holiday.topDestinations}>{holiday.topDestinations}</span>
              </div>

              {/* Card CTA Row */}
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
