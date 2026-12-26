/**
 * DashCharts.jsx
 * Shared SVG chart primitives for all role dashboards.
 * Pure React + SVG — no external chart libraries needed.
 */

const PALETTE = [
  '#3ecf8e',
  '#5b8dee',
  '#f7b731',
  '#fd9644',
  '#fc5c65',
  '#a55eea',
  '#26de81',
  '#2bcbba',
]

function numMax(values, floor = 1) {
  return Math.max(floor, ...values.map((v) => Number(v) || 0))
}

export function fmtMoney(n) {
  const v = Number(n) || 0
  if (v >= 1_000_000) return `NPR ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 1_000) return `NPR ${(v / 1_000).toFixed(1)}k`
  return `NPR ${v.toLocaleString()}`
}

export function fmtNum(v) {
  const n = Number(v) || 0
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

/** Vertical bar chart. data = [{ label, value }] */
export function MiniBarChart({
  data = [],
  color = PALETTE[0],
  height = 140,
  formatValue = fmtNum,
  emptyText = 'No data yet.',
}) {
  if (!data.length) return <p className="gd-dash-chart-empty">{emptyText}</p>

  const values = data.map((d) => Number(d.value) || 0)
  const max = numMax(values)
  const pad = { top: 8, right: 4, bottom: 28, left: 32 }
  const totalW = Math.max(260, data.length * 40)
  const innerW = totalW - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const gap = 6
  const barW = Math.max(10, (innerW - gap * (data.length - 1)) / data.length)
  const ySteps = 4
  const step = Math.ceil(max / ySteps) || 1

  return (
    <div className="gd-dash-chart gd-dash-chart-bar">
      <svg viewBox={`0 0 ${totalW} ${height}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Bar chart">
        {[...Array(ySteps + 1)].map((_, i) => {
          const val = step * i
          const yPos = pad.top + innerH - (val / (step * ySteps)) * innerH
          return (
            <g key={i}>
              <line x1={pad.left} y1={yPos} x2={totalW - pad.right} y2={yPos} className="gd-dash-chart-grid" />
              <text x={pad.left - 4} y={yPos + 4} textAnchor="end" className="gd-dash-chart-axis">{fmtNum(val)}</text>
            </g>
          )
        })}
        {data.map((entry, i) => {
          const val = Number(entry.value) || 0
          const h = (val / max) * innerH
          const x = pad.left + i * (barW + gap)
          const y = pad.top + innerH - h
          return (
            <g key={`${entry.label}-${i}`}>
              <title>{`${entry.label}: ${formatValue(val)}`}</title>
              <rect x={x} y={y} width={barW} height={Math.max(val > 0 ? 3 : 0, h)} rx={3} fill={color} className="gd-dash-chart-bar-rect" />
              <text x={x + barW / 2} y={height - 8} textAnchor="middle" className="gd-dash-chart-axis">{entry.label}</text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/** Line + area chart. data = [{ label, value }] */
export function MiniLineChart({
  data = [],
  color = PALETTE[1],
  height = 140,
  formatValue = fmtNum,
  emptyText = 'No data yet.',
}) {
  if (!data.length) return <p className="gd-dash-chart-empty">{emptyText}</p>

  const values = data.map((d) => Number(d.value) || 0)
  const max = numMax(values)
  const pad = { top: 10, right: 12, bottom: 28, left: 36 }
  const totalW = Math.max(260, data.length * 40)
  const innerW = totalW - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom

  const pts = data.map((d, i) => ({
    x: pad.left + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW),
    y: pad.top + innerH - ((Number(d.value) || 0) / max) * innerH,
    val: Number(d.value) || 0,
    label: d.label,
  }))

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${pad.top + innerH} L ${pts[0].x} ${pad.top + innerH} Z`
  const ySteps = 4
  const step = Math.ceil(max / ySteps) || 1
  return (
    <div className="gd-dash-chart gd-dash-chart-line">
      <svg viewBox={`0 0 ${totalW} ${height}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Line chart">
        {[...Array(ySteps + 1)].map((_, i) => {
          const val = step * i
          const yPos = pad.top + innerH - (val / (step * ySteps)) * innerH
          return (
            <g key={i}>
              <line x1={pad.left} y1={yPos} x2={totalW - pad.right} y2={yPos} className="gd-dash-chart-grid" />
              <text x={pad.left - 4} y={yPos + 4} textAnchor="end" className="gd-dash-chart-axis">{fmtNum(val)}</text>
            </g>
          )
        })}
        <path d={areaPath} fill={color} fillOpacity="0.06" />
        <path d={linePath} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
        {pts.map((p, i) => (
          <g key={`${p.label}-${i}`}>
            <title>{`${p.label}: ${formatValue(p.val)}`}</title>
            <circle cx={p.x} cy={p.y} r={3.5} fill={color} />
            <text x={p.x} y={height - 8} textAnchor="middle" className="gd-dash-chart-axis">{p.label}</text>
          </g>
        ))}
      </svg>
    </div>
  )
}

/** Donut chart. data = [{ label, value, color? }] */
export function DonutChart({
  data = [],
  size = 150,
  emptyText = 'No data yet.',
  centerLabel,
  centerSub,
}) {
  const filtered = data.filter((d) => Number(d.value) > 0)
  if (!filtered.length) return <p className="gd-dash-chart-empty">{emptyText}</p>

  const total = filtered.reduce((s, d) => s + Number(d.value), 0)
  const cx = size / 2, cy = size / 2
  const outerR = size * 0.40, innerR = size * 0.26
  let angle = -Math.PI / 2

  const slices = filtered.map((entry, i) => {
    const val = Number(entry.value) || 0
    const sweep = (val / total) * Math.PI * 2
    const start = angle
    angle += sweep
    const end = angle
    const large = sweep > Math.PI ? 1 : 0
    const col = entry.color || PALETTE[i % PALETTE.length]
    const x1 = cx + outerR * Math.cos(start), y1 = cy + outerR * Math.sin(start)
    const x2 = cx + outerR * Math.cos(end), y2 = cy + outerR * Math.sin(end)
    const x3 = cx + innerR * Math.cos(end), y3 = cy + innerR * Math.sin(end)
    const x4 = cx + innerR * Math.cos(start), y4 = cy + innerR * Math.sin(start)
    return {
      path: `M ${x1} ${y1} A ${outerR} ${outerR} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${innerR} ${innerR} 0 ${large} 0 ${x4} ${y4} Z`,
      color: col, label: entry.label, val, pct: Math.round((val / total) * 100),
    }
  })

  return (
    <div className="gd-dash-donut">
      <div className="gd-dash-donut-svg">
        <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Donut chart">
          {slices.map((s, i) => (
            <path key={i} d={s.path} fill={s.color}>
              <title>{`${s.label}: ${s.val} (${s.pct}%)`}</title>
            </path>
          ))}
          <text x={cx} y={cy - 4} textAnchor="middle" className="gd-dash-donut-center-val">{centerLabel ?? total}</text>
          <text x={cx} y={cy + 14} textAnchor="middle" className="gd-dash-donut-center-sub">{centerSub ?? 'total'}</text>
        </svg>
      </div>
      <ul className="gd-dash-donut-legend">
        {slices.map((s, i) => (
          <li key={i}><i style={{ background: s.color }} /><span>{s.label}</span><strong>{s.val}</strong></li>
        ))}
      </ul>
    </div>
  )
}

/** Horizontal bar chart. data = [{ label, value, color? }] */
export function HBarChart({ data = [], emptyText = 'No data yet.', formatValue = fmtNum }) {
  if (!data.length) return <p className="gd-dash-chart-empty">{emptyText}</p>
  const max = numMax(data.map((d) => d.value))
  return (
    <div className="gd-dash-hbar">
      {data.map((entry, i) => {
        const pct = Math.max(4, Math.round((Number(entry.value) || 0) / max * 100))
        const col = entry.color || PALETTE[i % PALETTE.length]
        return (
          <div className="gd-dash-hbar-row" key={`${entry.label}-${i}`}>
            <span className="gd-dash-hbar-label">{entry.label}</span>
            <div className="gd-dash-hbar-track">
              <span className="gd-dash-hbar-fill" style={{ width: `${pct}%`, background: col }} title={`${entry.label}: ${formatValue(entry.value)}`} />
            </div>
            <strong className="gd-dash-hbar-val">{formatValue(entry.value)}</strong>
          </div>
        )
      })}
    </div>
  )
}

/** Ring gauge (e.g. occupancy %). pct = 0-100 */
export function RingGauge({ pct = 0, color = PALETTE[0], size = 110, label = '', sublabel = '' }) {
  const r = (size - 14) / 2
  const circ = 2 * Math.PI * r
  const dash = ((Math.min(pct, 100) / 100) * circ).toFixed(2)
  const cx = size / 2, cy = size / 2
  return (
    <div className="gd-dash-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--gd-dash-ring-track, rgba(255,255,255,0.1))" strokeWidth={11} />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={11} strokeLinecap="round"
          strokeDasharray={`${dash} ${circ}`} transform={`rotate(-90 ${cx} ${cy})`}
          style={{ transition: 'stroke-dasharray 0.6s ease' }} />
        <text x={cx} y={cy - 3} textAnchor="middle" className="gd-dash-ring-val">{label || `${pct}%`}</text>
        {sublabel && <text x={cx} y={cy + 15} textAnchor="middle" className="gd-dash-ring-sub">{sublabel}</text>}
      </svg>
    </div>
  )
}

/** Row of KPI stat cards. items = [{ label, value, icon, color?, hint? }] */
export function StatBand({ items = [] }) {
  return (
    <div className="gd-dash-statband">
      {items.map((item, i) => (
        <div className="gd-dash-statcard" key={i} style={item.color ? { '--card-accent': item.color } : undefined}>
          {item.icon && <span className="gd-dash-statcard-icon">{item.icon}</span>}
          <div className="gd-dash-statcard-body">
            <strong className="gd-dash-statcard-val">{item.value}</strong>
            <span className="gd-dash-statcard-label">{item.label}</span>
            {item.hint && <em className="gd-dash-statcard-hint">{item.hint}</em>}
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * Modern Donut/Pie Chart with centered total & compact legend.
 * Perfect for 3-column analytics grids without empty gaps.
 */
export function DashboardDonutChart({
  data = [],
  total = 0,
  emptyLabel = 'No records yet',
  size = 114,
  strokeWidth = 15,
}) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const cx = size / 2
  const cy = size / 2

  const sum = data.reduce((acc, d) => acc + (Number(d.value) || 0), 0)
  const displayTotal = total > 0 ? total : sum
  const activeItems = data.filter((d) => Number(d.value) > 0)
  const hasData = displayTotal > 0 && activeItems.length > 0

  let accumulatedPct = 0

  return (
    <div className="gd-htl-donut-wrap">
      <div className="gd-htl-donut-svg-box">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="gd-htl-donut-svg"
          role="img"
          aria-label="Distribution chart"
        >
          {/* Background track circle */}
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            strokeWidth={strokeWidth}
            className="gd-htl-donut-track"
          />

          {/* Active colored segments */}
          {hasData ? (
            activeItems.map((item, i) => {
              const val = Number(item.value) || 0
              const pct = val / (displayTotal || 1)
              const dashLength = pct * circumference
              const dash = `${dashLength} ${circumference}`
              const offset = -(accumulatedPct * circumference)
              accumulatedPct += pct

              return (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke={item.color || PALETTE[i % PALETTE.length]}
                  strokeWidth={strokeWidth}
                  strokeDasharray={dash}
                  strokeDashoffset={offset}
                  strokeLinecap="butt"
                  transform={`rotate(-90 ${cx} ${cy})`}
                >
                  <title>{`${item.label}: ${val} (${Math.round(pct * 100)}%)`}</title>
                </circle>
              )
            })
          ) : (
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              strokeWidth={strokeWidth}
              strokeDasharray="4 4"
              className="gd-htl-donut-empty-ring"
            />
          )}

          {/* Center text */}
          <text
            x={cx}
            y={cy - 2}
            textAnchor="middle"
            dominantBaseline="central"
            className="gd-htl-donut-center-num"
          >
            {displayTotal}
          </text>
          <text
            x={cx}
            y={cy + 15}
            textAnchor="middle"
            dominantBaseline="central"
            className="gd-htl-donut-center-sub"
          >
            total
          </text>
        </svg>
      </div>

      {/* Legend list */}
      <div className="gd-htl-donut-legend">
        {data.length > 0 ? (
          data.map((item, i) => {
            const val = Number(item.value) || 0
            const pct = displayTotal > 0 ? Math.round((val / displayTotal) * 100) : 0
            return (
              <div key={i} className="gd-htl-donut-legend-row" title={`${item.label}: ${val}`}>
                <span
                  className="gd-htl-donut-legend-dot"
                  style={{ backgroundColor: item.color || PALETTE[i % PALETTE.length] }}
                />
                <span className="gd-htl-donut-legend-label">
                  {item.label}
                </span>
                <span className="gd-htl-donut-legend-val">
                  <strong>{val}</strong>
                  {displayTotal > 0 && (
                    <small className="gd-htl-donut-legend-pct">{pct}%</small>
                  )}
                </span>
              </div>
            )
          })
        ) : (
          <p className="text-xs text-muted py-3">{emptyLabel}</p>
        )}
      </div>
    </div>
  )
}

/**
 * Centered responsive Bar Chart for monthly volume metrics.
 */
export function DashboardBarChart({
  data = [],
  height = 125,
  width = 300,
  barColor = '#10b981',
}) {
  if (!data.length) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', minHeight: 90, opacity: 0.5, fontSize: '0.8125rem' }}>
        No booking trend data yet.
      </div>
    )
  }
  const max = Math.max(1, ...data.map((d) => Number(d.value) || 0))
  const pad = { top: 18, right: 10, bottom: 24, left: 10 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const count = data.length
  const gap = 12
  const barW = Math.max(16, (innerW - gap * (count - 1)) / count)

  return (
    <div className="gd-htl-barchart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Monthly trend"
      >
        <line
          x1={pad.left}
          y1={pad.top + innerH}
          x2={width - pad.right}
          y2={pad.top + innerH}
          stroke="currentColor"
          strokeOpacity={0.12}
          strokeWidth="1"
        />
        <line
          x1={pad.left}
          y1={pad.top + innerH / 2}
          x2={width - pad.right}
          y2={pad.top + innerH / 2}
          stroke="currentColor"
          strokeOpacity={0.06}
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        {data.map((entry, i) => {
          const val = Number(entry.value) || 0
          const h = (val / max) * innerH
          const x = pad.left + i * (barW + gap)
          const barHeight = Math.max(val > 0 ? 8 : 3, h)
          const y = pad.top + innerH - barHeight

          return (
            <g key={i} className="gd-htl-bar-group">
              {val > 0 && (
                <text
                  x={x + barW / 2}
                  y={y - 5}
                  textAnchor="middle"
                  className="gd-htl-bar-val"
                >
                  {val}
                </text>
              )}
              <rect
                x={x}
                y={y}
                width={barW}
                height={barHeight}
                rx={4}
                className="gd-htl-bar-rect"
                fill={val > 0 ? barColor : '#94a3b8'}
                opacity={val > 0 ? 1 : 0.28}
              >
                <title>{`${entry.label}: ${val}`}</title>
              </rect>
              <text
                x={x + barW / 2}
                y={pad.top + innerH + 16}
                textAnchor="middle"
                className="gd-htl-bar-label"
              >
                {entry.label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

