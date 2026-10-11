const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const CHART_COLORS = [
  'var(--adm-mark)',
  'var(--color-brand)',
  '#5ab0ff',
  'var(--adm-warn)',
  '#9c27b0',
  'var(--adm-bad)',
  '#26a69a',
  '#78909c',
]

export function formatChartLabel(value) {
  if (!value) return 'Unknown'
  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function formatMonthLabel(entry) {
  const m = entry?._id?.m
  const y = entry?._id?.y
  if (!m || !y) return '?'
  return `${MONTHS[m - 1] || m} '${String(y).slice(-2)}`
}

function chartMax(values, floor = 1) {
  return Math.max(floor, ...values.map((v) => Number(v) || 0))
}

export function AdmBarChart({
  data = [],
  valueKey = 'count',
  getLabel = formatMonthLabel,
  height = 168,
  barColor = 'var(--adm-mark)',
  formatValue = (v) => String(v),
}) {
  if (!data.length) {
    return <p className="gd-adm-muted">No data yet.</p>
  }

  const values = data.map((d) => Number(d[valueKey]) || 0)
  const max = chartMax(values)
  const pad = { top: 12, right: 8, bottom: 28, left: 36 }
  const width = Math.max(280, data.length * 44)
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const gap = 8
  const barW = Math.max(12, (innerW - gap * (data.length - 1)) / data.length)

  const yTicks = 4
  const tickStep = Math.ceil(max / yTicks) || 1

  return (
    <div className="gd-adm-chart gd-adm-chart-bar">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Bar chart"
        preserveAspectRatio="xMidYMid meet"
      >
        {[...Array(yTicks + 1)].map((_, i) => {
          const val = tickStep * i
          const y = pad.top + innerH - (val / (tickStep * yTicks)) * innerH
          return (
            <g key={i}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                className="gd-adm-chart-grid"
              />
              <text x={pad.left - 6} y={y + 4} textAnchor="end" className="gd-adm-chart-axis">
                {val}
              </text>
            </g>
          )
        })}

        {data.map((entry, i) => {
          const val = Number(entry[valueKey]) || 0
          const h = (val / max) * innerH
          const x = pad.left + i * (barW + gap)
          const y = pad.top + innerH - h
          const label = getLabel(entry)
          return (
            <g key={`${label}-${i}`}>
              <title>{`${label}: ${formatValue(val)}`}</title>
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(h, val > 0 ? 3 : 0)}
                rx={4}
                className="gd-adm-chart-bar-fill"
                style={{ fill: barColor }}
              />
              <text
                x={x + barW / 2}
                y={height - 8}
                textAnchor="middle"
                className="gd-adm-chart-axis"
              >
                {label}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export function AdmLineChart({
  data = [],
  valueKey = 'revenue',
  getLabel = formatMonthLabel,
  height = 168,
  strokeColor = 'var(--color-brand)',
  formatValue = (v) => `NPR ${Number(v).toLocaleString()}`,
}) {
  if (!data.length) {
    return <p className="gd-adm-muted">No data yet.</p>
  }

  const values = data.map((d) => Number(d[valueKey]) || 0)
  const max = chartMax(values)
  const pad = { top: 12, right: 12, bottom: 28, left: 52 }
  const width = Math.max(280, data.length * 44)
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom

  const points = data.map((entry, i) => {
    const val = Number(entry[valueKey]) || 0
    const x = pad.left + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW)
    const y = pad.top + innerH - (val / max) * innerH
    return { x, y, val, label: getLabel(entry) }
  })

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${pad.top + innerH} L ${points[0].x} ${pad.top + innerH} Z`

  const yTicks = 4
  const tickStep = Math.ceil(max / yTicks) || 1

  return (
    <div className="gd-adm-chart gd-adm-chart-line">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Line chart"
        preserveAspectRatio="xMidYMid meet"
      >
        {[...Array(yTicks + 1)].map((_, i) => {
          const val = tickStep * i
          const y = pad.top + innerH - (val / (tickStep * yTicks)) * innerH
          return (
            <g key={i}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                className="gd-adm-chart-grid"
              />
              <text x={pad.left - 6} y={y + 4} textAnchor="end" className="gd-adm-chart-axis">
                {val >= 1000 ? `${Math.round(val / 1000)}k` : val}
              </text>
            </g>
          )
        })}

        <path d={areaPath} className="gd-adm-chart-area" style={{ fill: strokeColor }} />
        <path d={linePath} className="gd-adm-chart-line-stroke" style={{ stroke: strokeColor }} />

        {points.map((p, i) => (
          <g key={`${p.label}-${i}`}>
            <title>{`${p.label}: ${formatValue(p.val)}`}</title>
            <circle cx={p.x} cy={p.y} r={4} className="gd-adm-chart-dot" style={{ fill: strokeColor }} />
            <text x={p.x} y={height - 8} textAnchor="middle" className="gd-adm-chart-axis">
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}

export function AdmDonutChart({
  data = [],
  labelKey = '_id',
  valueKey = 'count',
  size = 168,
  formatLabel = formatChartLabel,
}) {
  if (!data.length) {
    return <p className="gd-adm-muted">No data yet.</p>
  }

  const total = data.reduce((sum, d) => sum + (Number(d[valueKey]) || 0), 0)
  if (total <= 0) {
    return <p className="gd-adm-muted">No data yet.</p>
  }

  const cx = size / 2
  const cy = size / 2
  const outerR = size * 0.38
  const innerR = size * 0.24
  let angle = -Math.PI / 2

  const slices = data.map((entry, i) => {
    const val = Number(entry[valueKey]) || 0
    const slice = (val / total) * Math.PI * 2
    const start = angle
    const end = angle + slice
    angle = end

    const x1 = cx + outerR * Math.cos(start)
    const y1 = cy + outerR * Math.sin(start)
    const x2 = cx + outerR * Math.cos(end)
    const y2 = cy + outerR * Math.sin(end)
    const x3 = cx + innerR * Math.cos(end)
    const y3 = cy + innerR * Math.sin(end)
    const x4 = cx + innerR * Math.cos(start)
    const y4 = cy + innerR * Math.sin(start)
    const large = slice > Math.PI ? 1 : 0
    const color = CHART_COLORS[i % CHART_COLORS.length]
    const label = formatLabel(entry[labelKey])

    return {
      path: `M ${x1} ${y1} A ${outerR} ${outerR} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${innerR} ${innerR} 0 ${large} 0 ${x4} ${y4} Z`,
      color,
      label,
      val,
      pct: Math.round((val / total) * 100),
    }
  })

  return (
    <div className="gd-adm-chart gd-adm-chart-donut">
      <div className="gd-adm-chart-donut-visual">
        <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Donut chart">
          {slices.map((slice, i) => (
            <path key={i} d={slice.path} fill={slice.color}>
              <title>{`${slice.label}: ${slice.val} (${slice.pct}%)`}</title>
            </path>
          ))}
          <text x={cx} y={cy - 2} textAnchor="middle" className="gd-adm-chart-donut-total">
            {total}
          </text>
          <text x={cx} y={cy + 14} textAnchor="middle" className="gd-adm-chart-donut-sub">
            total
          </text>
        </svg>
      </div>
      <ul className="gd-adm-chart-legend">
        {slices.map((slice, i) => (
          <li key={i}>
            <i style={{ background: slice.color }} />
            <span>{slice.label}</span>
            <strong>{slice.val}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function AdmHBarChart({
  data = [],
  labelKey = '_id',
  valueKey = 'count',
  formatLabel = formatChartLabel,
}) {
  if (!data.length) {
    return <p className="gd-adm-muted">No data yet.</p>
  }

  const max = chartMax(data.map((d) => d[valueKey]))

  return (
    <div className="gd-adm-chart gd-adm-chart-hbar">
      {data.map((entry, i) => {
        const val = Number(entry[valueKey]) || 0
        const pct = Math.round((val / max) * 100)
        const label = formatLabel(entry[labelKey])
        const color = CHART_COLORS[i % CHART_COLORS.length]
        return (
          <div className="gd-adm-chart-hbar-row" key={`${label}-${i}`}>
            <span className="gd-adm-chart-hbar-label">{label}</span>
            <div className="gd-adm-chart-hbar-track">
              <i style={{ width: `${pct}%`, background: color }} title={`${label}: ${val}`} />
            </div>
            <strong>{val}</strong>
          </div>
        )
      })}
    </div>
  )
}
