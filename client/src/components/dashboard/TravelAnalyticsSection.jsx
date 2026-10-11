import React, { useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import {
  BarChart2,
  Building2,
  UserCheck,
  Package,
  Calendar,
  MapPin,
  ChevronRight,
  ArrowRight,
} from 'lucide-react'

// Demo benchmarks matching the requested UI showcase
const DEFAULT_ACTIVITY_MONTHS = ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct']
const DEFAULT_BOOKING_SERIES = [2, 3.2, 4.6, 3.6, 7.0, 6.0]
const DEFAULT_COMPLETED_SERIES = [0.6, 0.9, 2.0, 1.5, 4.0, 3.0]

const DEFAULT_UPCOMING = [
  {
    id: 'up-1',
    title: 'Hotel Lakefront Pokhara — Standard Room',
    date: '18 Oct 2026',
    status: 'Pending',
    statusClass: 'pending',
    image: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=300&q=80',
    link: '/tourist/bookings',
  },
  {
    id: 'up-2',
    title: 'Guide: Pemba Sherpa',
    date: '22 Oct 2026',
    status: 'Accepted',
    statusClass: 'accepted',
    image: 'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=300&q=80',
    link: '/tourist/bookings',
  },
  {
    id: 'up-3',
    title: 'Chitwan Jungle Safari',
    date: '27 Oct 2026',
    status: 'Upcoming',
    statusClass: 'upcoming',
    image: 'https://images.unsplash.com/photo-1575550959106-5a7defe28b56?auto=format&fit=crop&w=300&q=80',
    link: '/tourist/bookings',
  },
]

const DEFAULT_PLANS = [
  {
    id: 'plan-1',
    title: 'Nepal trip — 9 days (October)',
    location: 'Pokhara',
    status: 'Draft',
    image: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=400&q=80',
    link: '/plan',
  },
  {
    id: 'plan-2',
    title: 'Custom package — Chitwan',
    location: 'Chitwan',
    status: 'Draft',
    image: 'https://images.unsplash.com/photo-1557050543-4d5f4e07ef46?auto=format&fit=crop&w=400&q=80',
    link: '/tourist/package',
  },
  {
    id: 'plan-3',
    title: 'Annapurna Region trip — 2 days',
    location: 'Annapurna Region',
    status: 'Draft',
    image: 'https://images.unsplash.com/photo-1585409677983-0f6c41ca9c3b?auto=format&fit=crop&w=400&q=80',
    link: '/plan',
  },
]

/**
 * Generates smooth cubic Bezier path for points (Catmull-Rom spline)
 */
function getSplinePath(pts) {
  if (!pts || pts.length === 0) return ''
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`

  let path = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = i > 0 ? pts[i - 1] : pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = i < pts.length - 2 ? pts[i + 2] : p2

    const cp1x = p1.x + (p2.x - p0.x) / 6
    const cp1y = p1.y + (p2.y - p0.y) / 6
    const cp2x = p2.x - (p3.x - p1.x) / 6
    const cp2y = p2.y - (p3.y - p1.y) / 6

    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`
  }

  return path
}

/**
 * Spline dual-curve area chart for "Booking activity"
 */
function BookingActivityChart({ months, bookingsSeries, completedSeries }) {
  const [activeTooltip, setActiveTooltip] = useState(null)

  const width = 580
  const height = 190
  const pad = { top: 22, right: 24, bottom: 30, left: 28 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom

  const maxVal = 8
  const yTicks = [8, 6, 4, 2, 0]

  const count = months.length
  const stepX = innerW / Math.max(1, count - 1)

  const bookingPts = bookingsSeries.map((val, i) => ({
    x: pad.left + i * stepX,
    y: pad.top + innerH - (Math.min(maxVal, Math.max(0, val)) / maxVal) * innerH,
    val,
    label: months[i],
  }))

  const completedPts = completedSeries.map((val, i) => ({
    x: pad.left + i * stepX,
    y: pad.top + innerH - (Math.min(maxVal, Math.max(0, val)) / maxVal) * innerH,
    val,
    label: months[i],
  }))

  const bookingLine = getSplinePath(bookingPts)
  const completedLine = getSplinePath(completedPts)

  const groundY = pad.top + innerH
  const bookingArea = bookingPts.length
    ? `${bookingLine} L ${bookingPts[bookingPts.length - 1].x.toFixed(1)} ${groundY} L ${bookingPts[0].x.toFixed(1)} ${groundY} Z`
    : ''

  const completedArea = completedPts.length
    ? `${completedLine} L ${completedPts[completedPts.length - 1].x.toFixed(1)} ${groundY} L ${completedPts[0].x.toFixed(1)} ${groundY} Z`
    : ''

  return (
    <div className="gd-ta-chart-wrap" style={{ position: 'relative' }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="gd-ta-chart-svg"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="gdTaBlueGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.22" />
            <stop offset="90%" stopColor="#2563eb" stopOpacity="0.01" />
            <stop offset="100%" stopColor="#2563eb" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="gdTaGreenGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#16a34a" stopOpacity="0.18" />
            <stop offset="90%" stopColor="#16a34a" stopOpacity="0.01" />
            <stop offset="100%" stopColor="#16a34a" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines & Y labels */}
        {yTicks.map((yVal) => {
          const yPos = pad.top + innerH - (yVal / maxVal) * innerH
          return (
            <g key={yVal} className="gd-ta-grid-row">
              <text
                x={pad.left - 8}
                y={yPos + 4}
                textAnchor="end"
                className="gd-ta-axis-text"
              >
                {yVal}
              </text>
              <line
                x1={pad.left}
                y1={yPos}
                x2={width - pad.right}
                y2={yPos}
                className="gd-ta-grid-line"
              />
            </g>
          )
        })}

        {/* X labels */}
        {months.map((m, i) => {
          const xPos = pad.left + i * stepX
          return (
            <text
              key={m}
              x={xPos}
              y={height - 8}
              textAnchor="middle"
              className="gd-ta-axis-text is-x"
            >
              {m}
            </text>
          )
        })}

        {/* Area Fills */}
        {bookingArea && (
          <path d={bookingArea} fill="url(#gdTaBlueGrad)" className="gd-ta-area-blue" />
        )}
        {completedArea && (
          <path d={completedArea} fill="url(#gdTaGreenGrad)" className="gd-ta-area-green" />
        )}

        {/* Lines */}
        {completedLine && (
          <path
            d={completedLine}
            fill="none"
            stroke="#16a34a"
            strokeWidth="2.2"
            strokeLinecap="round"
            className="gd-ta-line-green"
          />
        )}
        {bookingLine && (
          <path
            d={bookingLine}
            fill="none"
            stroke="#2563eb"
            strokeWidth="2.4"
            strokeLinecap="round"
            className="gd-ta-line-blue"
          />
        )}

        {/* Dots for Completed */}
        {completedPts.map((pt, i) => (
          <g
            key={`comp-${i}`}
            onMouseEnter={() =>
              setActiveTooltip({
                type: 'Completed',
                val: pt.val,
                month: pt.label,
                x: pt.x,
                y: pt.y,
                color: '#16a34a',
              })
            }
            onMouseLeave={() => setActiveTooltip(null)}
            className="gd-ta-dot-hit"
          >
            <circle
              cx={pt.x}
              cy={pt.y}
              r="4"
              fill="#16a34a"
              stroke="#ffffff"
              strokeWidth="1.6"
              className="gd-ta-circle-pt"
            />
          </g>
        ))}

        {/* Dots for Bookings */}
        {bookingPts.map((pt, i) => (
          <g
            key={`book-${i}`}
            onMouseEnter={() =>
              setActiveTooltip({
                type: 'Bookings',
                val: pt.val,
                month: pt.label,
                x: pt.x,
                y: pt.y,
                color: '#2563eb',
              })
            }
            onMouseLeave={() => setActiveTooltip(null)}
            className="gd-ta-dot-hit"
          >
            <circle
              cx={pt.x}
              cy={pt.y}
              r="4"
              fill="#2563eb"
              stroke="#ffffff"
              strokeWidth="1.6"
              className="gd-ta-circle-pt"
            />
          </g>
        ))}
      </svg>

      {/* Floating tooltip */}
      {activeTooltip && (
        <div
          className="gd-ta-tooltip"
          style={{
            left: `${(activeTooltip.x / width) * 100}%`,
            top: `${activeTooltip.y - 34}px`,
          }}
        >
          <span
            className="gd-ta-tooltip-dot"
            style={{ backgroundColor: activeTooltip.color }}
          />
          <strong>{activeTooltip.type}:</strong> {activeTooltip.val} ({activeTooltip.month})
        </div>
      )}
    </div>
  )
}

/**
 * Donut chart for "Booking status" with centered total count
 */
function BookingStatusDonut({ data, total }) {
  const size = 144
  const strokeWidth = 20
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const cx = size / 2
  const cy = size / 2

  const safeTotal = total > 0 ? total : 1
  let accumulatedPct = 0

  return (
    <div className="gd-ta-donut-svg-wrap">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="gd-ta-donut-svg"
      >
        {/* Background track */}
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth={strokeWidth}
        />

        {/* Colored Segments */}
        {data.map((item) => {
          const count = Number(item.count) || 0
          if (count <= 0) return null
          const pct = count / safeTotal
          const dash = `${pct * circumference} ${circumference}`
          const offset = -(accumulatedPct * circumference)
          accumulatedPct += pct

          return (
            <circle
              key={item.key}
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke={item.color}
              strokeWidth={strokeWidth}
              strokeDasharray={dash}
              strokeDashoffset={offset}
              strokeLinecap="butt"
              transform={`rotate(-90 ${cx} ${cy})`}
            >
              <title>{`${item.label}: ${item.count}`}</title>
            </circle>
          )
        })}

        {/* Center Text */}
        <text
          x={cx}
          y={cy - 2}
          textAnchor="middle"
          dominantBaseline="central"
          className="gd-ta-donut-center-num"
        >
          {total}
        </text>
        <text
          x={cx}
          y={cy + 17}
          textAnchor="middle"
          dominantBaseline="central"
          className="gd-ta-donut-center-sub"
        >
          total
        </text>
      </svg>
    </div>
  )
}

export default function TravelAnalyticsSection({
  trips = [],
  bookings = [],
  wishlistCount = 0,
}) {
  // 1. Booking Status Distribution
  const statusCounts = useMemo(() => {
    if (!bookings.length) {
      return { accepted: 1, pending: 1, cancelled: 5, rejected: 1 }
    }
    const counts = { accepted: 0, pending: 0, cancelled: 0, rejected: 0 }
    bookings.forEach((b) => {
      const s = String(b.status || '').toLowerCase()
      if (s === 'confirmed' || s === 'accepted' || s === 'completed') {
        counts.accepted++
      } else if (s === 'pending') {
        counts.pending++
      } else if (s === 'cancelled') {
        counts.cancelled++
      } else if (s === 'rejected') {
        counts.rejected++
      } else {
        counts.pending++
      }
    })
    return counts
  }, [bookings])

  const totalStatus =
    statusCounts.accepted +
    statusCounts.pending +
    statusCounts.cancelled +
    statusCounts.rejected

  const statusData = [
    { key: 'accepted', label: 'Accepted', count: statusCounts.accepted, color: '#10b981' },
    { key: 'pending', label: 'Pending', count: statusCounts.pending, color: '#f59e0b' },
    { key: 'cancelled', label: 'Cancelled', count: statusCounts.cancelled, color: '#f43f5e' },
    { key: 'rejected', label: 'Rejected', count: statusCounts.rejected, color: '#8b5cf6' },
  ]

  // 2. Booking Mix (Categories)
  const mixData = useMemo(() => {
    let hotelCount = 4
    let guideCount = 3
    let packageCount = 1

    if (bookings.length > 0) {
      hotelCount = 0
      guideCount = 0
      packageCount = 0
      bookings.forEach((b) => {
        const t = String(b.type || '').toLowerCase()
        if (t === 'hotel') hotelCount++
        else if (t === 'guide') guideCount++
        else if (t === 'package') packageCount++
        else hotelCount++
      })
      if (hotelCount === 0 && guideCount === 0 && packageCount === 0) {
        hotelCount = 4
        guideCount = 3
        packageCount = 1
      }
    }

    const total = hotelCount + guideCount + packageCount || 1

    return [
      {
        label: 'Hotel',
        count: hotelCount,
        percentage: Math.min(100, Math.round((hotelCount / total) * 100)),
        icon: <Building2 className="w-3.5 h-3.5" />,
        iconColor: '#2563eb',
        iconBg: '#eff6ff',
        barColor: '#2563eb',
      },
      {
        label: 'Guide',
        count: guideCount,
        percentage: Math.min(100, Math.round((guideCount / total) * 100)),
        icon: <UserCheck className="w-3.5 h-3.5" />,
        iconColor: '#10b981',
        iconBg: '#ecfdf5',
        barColor: '#10b981',
      },
      {
        label: 'Package',
        count: packageCount,
        percentage: Math.min(100, Math.round((packageCount / total) * 100)),
        icon: <Package className="w-3.5 h-3.5" />,
        iconColor: '#8b5cf6',
        iconBg: '#f5f3ff',
        barColor: '#8b5cf6',
      },
    ]
  }, [bookings])

  // 3. Upcoming Bookings List
  const upcomingList = useMemo(() => {
    if (bookings.length > 0) {
      const active = bookings.filter((b) =>
        ['confirmed', 'accepted', 'pending', 'upcoming'].includes(
          String(b.status).toLowerCase()
        )
      )
      if (active.length > 0) {
        return active.slice(0, 3).map((b, idx) => {
          const rawStatus = String(b.status || 'Pending')
          const displayStatus =
            rawStatus.charAt(0).toUpperCase() + rawStatus.slice(1).toLowerCase()
          let dateStr = 'Upcoming'
          const dt = b.checkIn || b.startDate || b.date
          if (dt) {
            try {
              dateStr = new Date(dt).toLocaleDateString(undefined, {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })
            } catch {
              dateStr = String(dt).slice(0, 10)
            }
          }
          const title =
            b.title ||
            b.hotel?.name ||
            b.guide?.name ||
            b.package?.name ||
            `Booking #${idx + 1}`
          const image =
            b.hotel?.images?.[0] ||
            b.hotel?.image ||
            b.package?.images?.[0] ||
            b.guide?.image ||
            DEFAULT_UPCOMING[idx % DEFAULT_UPCOMING.length].image

          return {
            id: b._id || b.id || idx,
            title,
            date: dateStr,
            status: displayStatus,
            statusClass: displayStatus.toLowerCase(),
            image,
            link: '/tourist/bookings',
          }
        })
      }
    }
    return DEFAULT_UPCOMING
  }, [bookings])

  // 5. Continue Planning List
  const continueList = useMemo(() => {
    if (trips.length > 0) {
      return trips.slice(0, 3).map((t, idx) => {
        const id = t.id || t._id
        const place =
          t?.destinations?.[0]?.name ||
          t?.prefs?.startingLocation ||
          'Nepal'
        const title = t.title || `${place} trip — Planned`
        const image =
          t?.destinations?.[0]?.image ||
          DEFAULT_PLANS[idx % DEFAULT_PLANS.length].image

        return {
          id,
          title,
          location: place,
          status: t.status || 'Draft',
          image,
          link: `/tourist/trips/${id}`,
        }
      })
    }
    return DEFAULT_PLANS
  }, [trips])

  return (
    <section className="gd-ta-section" aria-label="Travel analytics">
      {/* Masthead Header */}
      <div className="gd-ta-mast">
        <div className="gd-ta-mast-icon">
          <BarChart2 className="w-5 h-5 text-slate-700" />
        </div>
        <div>
          <h2 className="gd-ta-mast-title">Travel analytics</h2>
          <p className="gd-ta-mast-sub">Your travel activity and booking insights</p>
        </div>
      </div>

      {/* Row 1: Activity Chart + Booking Status Donut */}
      <div className="gd-ta-grid-top">
        {/* Left: Booking activity */}
        <div className="gd-ta-card gd-ta-card-activity">
          <div className="gd-ta-card-head">
            <div>
              <h3 className="gd-ta-card-title">Booking activity</h3>
              <p className="gd-ta-card-sub">Bookings vs completed (last 6 months)</p>
            </div>
            <div className="gd-ta-legend-inline">
              <span className="gd-ta-legend-item">
                <span className="gd-ta-legend-pill is-blue" />
                Bookings
              </span>
              <span className="gd-ta-legend-item">
                <span className="gd-ta-legend-pill is-green" />
                Completed
              </span>
            </div>
          </div>
          <BookingActivityChart
            months={DEFAULT_ACTIVITY_MONTHS}
            bookingsSeries={DEFAULT_BOOKING_SERIES}
            completedSeries={DEFAULT_COMPLETED_SERIES}
          />
        </div>

        {/* Right: Booking status */}
        <div className="gd-ta-card gd-ta-card-status">
          <div className="gd-ta-card-head">
            <div>
              <h3 className="gd-ta-card-title">Booking status</h3>
              <p className="gd-ta-card-sub">Current booking distribution</p>
            </div>
          </div>
          <div className="gd-ta-status-body">
            <BookingStatusDonut data={statusData} total={totalStatus} />
            <div className="gd-ta-status-legend">
              {statusData.map((item) => (
                <div key={item.key} className="gd-ta-status-legend-row">
                  <span
                    className="gd-ta-status-legend-dot"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="gd-ta-status-legend-label">{item.label}</span>
                  <strong className="gd-ta-status-legend-val">{item.count}</strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: Booking mix + Your travel footprint + Upcoming bookings */}
      <div className="gd-ta-grid-mid">
        {/* Left: Booking mix */}
        <div className="gd-ta-card gd-ta-card-mix">
          <div className="gd-ta-card-head">
            <div>
              <h3 className="gd-ta-card-title">Booking mix</h3>
              <p className="gd-ta-card-sub">Categories booked so far</p>
            </div>
          </div>
          <div className="gd-ta-mix-list">
            {mixData.map((item) => (
              <div key={item.label} className="gd-ta-mix-row">
                <div
                  className="gd-ta-mix-icon-wrap"
                  style={{ backgroundColor: item.iconBg, color: item.iconColor }}
                >
                  {item.icon}
                </div>
                <span className="gd-ta-mix-label">{item.label}</span>
                <div className="gd-ta-mix-bar-track">
                  <div
                    className="gd-ta-mix-bar-fill"
                    style={{
                      width: `${item.percentage}%`,
                      backgroundColor: item.barColor,
                    }}
                  />
                </div>
                <strong className="gd-ta-mix-count">{item.count}</strong>
              </div>
            ))}
          </div>
        </div>

        {/* Middle: Continue planning (2 recents) */}
        <div className="gd-ta-card gd-ta-card-continue">
          <div className="gd-ta-card-head">
            <div>
              <h3 className="gd-ta-card-title">Continue planning</h3>
              <p className="gd-ta-card-sub">Recent drafts & saved routes</p>
            </div>
            <Link to="/tourist/trips" className="gd-ta-see-all">
              View all <ArrowRight className="w-3 h-3 inline ml-0.5" />
            </Link>
          </div>
          <div className="gd-ta-continue-list">
            {continueList.slice(0, 2).map((plan) => (
              <div key={plan.id} className="gd-ta-continue-item">
                <img
                  src={plan.image}
                  alt={plan.title}
                  className="gd-ta-continue-img"
                  loading="lazy"
                />
                <div className="gd-ta-continue-details">
                  <h4 className="gd-ta-continue-name" title={plan.title}>
                    {plan.title}
                  </h4>
                  <p className="gd-ta-continue-meta">
                    <MapPin className="w-3 h-3 inline mr-1 text-slate-400" />
                    {plan.location} • {plan.status}
                  </p>
                </div>
                <Link to={plan.link} className="gd-ta-continue-action">
                  Continue <ArrowRight className="w-3.5 h-3.5 inline ml-0.5" />
                </Link>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Upcoming bookings */}
        <div className="gd-ta-card gd-ta-card-upcoming">
          <div className="gd-ta-card-head">
            <div>
              <h3 className="gd-ta-card-title">Upcoming bookings</h3>
              <p className="gd-ta-card-sub">View and manage your upcoming trips</p>
            </div>
            <Link to="/tourist/bookings" className="gd-ta-see-all">
              View all <ArrowRight className="w-3 h-3 inline ml-0.5" />
            </Link>
          </div>
          <div className="gd-ta-upcoming-list">
            {upcomingList.map((item) => (
              <Link
                key={item.id}
                to={item.link}
                className="gd-ta-upcoming-item"
              >
                <img
                  src={item.image}
                  alt={item.title}
                  className="gd-ta-upcoming-img"
                  loading="lazy"
                />
                <div className="gd-ta-upcoming-details">
                  <h4 className="gd-ta-upcoming-name" title={item.title}>
                    {item.title}
                  </h4>
                  <p className="gd-ta-upcoming-date">
                    <Calendar className="w-3 h-3 inline mr-1 text-slate-400" />
                    {item.date}
                  </p>
                </div>
                <span className={`gd-ta-badge is-${item.statusClass}`}>
                  {item.status}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 gd-ta-upcoming-chevron" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
