import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUp,
  ArrowDown,
  BarChart3,
  CalendarDays,
  Clock,
  Coins,
  Users,
} from 'lucide-react'
import { useLanguage } from '../../context/LanguageContext'
import { toNepaliDigits } from '../../context/translations'
import './modernDashboard.css'

export const DASH_PALETTE = [
  '#2f8f5b',
  '#3b82f6',
  '#0d9488',
  '#f59e0b',
  '#e1574c',
  '#7c3aed',
]

export function fmtNpr(value) {
  const n = Number(value) || 0
  return `NPR ${Math.round(n).toLocaleString()}`
}

export function fmtNprCompact(value) {
  const v = Number(value) || 0
  if (v >= 1_000_000) return `NPR ${(v / 1_000_000).toFixed(1)}M`
  if (v >= 10_000) return `NPR ${(v / 1_000).toFixed(1)}k`
  return `NPR ${Math.round(v).toLocaleString()}`
}

export function fmtCompact(value) {
  const n = Number(value) || 0
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`
  return String(Math.round(n))
}

function niceMax(values) {
  const raw = Math.max(1, ...values.map((v) => Number(v) || 0))
  const mag = 10 ** Math.floor(Math.log10(raw))
  const norm = raw / mag
  if (norm <= 1) return mag
  if (norm <= 2) return 2 * mag
  if (norm <= 5) return 5 * mag
  return 10 * mag
}

function buildYTicks(values) {
  const max = niceMax(values)
  const stepCount = max <= 4 ? Math.max(1, max) : 4
  const ticks = []
  for (let i = 0; i <= stepCount; i++) {
    ticks.push((max / stepCount) * i)
  }
  return { max, ticks }
}

const NE_MONTHS_SHORT = [
  'जनवरी', 'फेब्रुअरी', 'मार्च', 'अप्रिल', 'मे', 'जुन',
  'जुलाई', 'अगस्ट', 'सेप्टेम्बर', 'अक्टोबर', 'नोभेम्बर', 'डिसेम्बर',
]

function formatDateAndTime(now, isNepali = false) {
  if (isNepali) {
    const month = NE_MONTHS_SHORT[now.getMonth()] || ''
    const date = `${month} ${toNepaliDigits(now.getDate())}, ${toNepaliDigits(now.getFullYear())}`
    const h24 = now.getHours()
    const h12 = h24 % 12 || 12
    const min = String(now.getMinutes()).padStart(2, '0')
    const period = h24 < 12 ? 'बिहान' : h24 < 17 ? 'दिउँसो' : 'साँझ'
    const time = `${toNepaliDigits(h12)}:${toNepaliDigits(min)} ${period}`
    return { date, time }
  }
  const month = now.toLocaleString('en-US', { month: 'short' })
  const date = `${month} ${now.getDate()}, ${now.getFullYear()}`
  const time = now.toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  })
  return { date, time }
}

export function ModernDashHeader({
  icon: Icon,
  titleBold,
  titleLight = 'Dashboard',
  subtitle,
  cta,
  secondaryAction,
}) {
  const { isNepali, t } = useLanguage()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(id)
  }, [])

  const { date, time } = formatDateAndTime(now, isNepali)

  return (
    <header className="gd-mdash-header">
      <div className="gd-mdash-header-left">
        <div className="gd-mdash-logo-ring" aria-hidden="true">
          <div className="gd-mdash-logo-ring-inner">
            {Icon ? <Icon className="h-4 w-4" /> : null}
          </div>
        </div>
        <div className="gd-mdash-header-title-wrap">
          <h1 className="gd-mdash-header-title">
            {t(titleBold)} <span>{t(titleLight)}</span>
          </h1>
          {subtitle ? <p className="gd-mdash-header-sub">{t(subtitle)}</p> : null}
        </div>
      </div>

      <div className="gd-mdash-header-actions">
        <span className="gd-mdash-pill-date">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{date}</span>
          <span className="gd-mdash-pill-sep" aria-hidden="true" />
          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="gd-mdash-pill-time">{time}</span>
        </span>
        {secondaryAction || null}
        {cta || null}
      </div>
    </header>
  )
}

const FALLBACK_KPI_ICONS = [Coins, CalendarDays, Users, BarChart3]

export function ModernKpiCard({
  icon: IconProp,
  tone,
  label,
  value,
  delta,
  deltaTone = 'good',
  caption,
  to,
}) {
  const Icon = IconProp || FALLBACK_KPI_ICONS[0]
  const deltaClass =
    deltaTone === 'down'
      ? 'gd-mdash-delta gd-mdash-delta--down'
      : deltaTone === 'warn'
        ? 'gd-mdash-delta gd-mdash-delta--warn'
        : deltaTone === 'muted'
          ? 'gd-mdash-delta gd-mdash-delta--muted'
          : 'gd-mdash-delta'

  const showArrow = deltaTone === 'good' || deltaTone === 'down'
  const toneClass = tone ? ` is-${tone}` : ''

  const inner = (
    <>
      <div className="gd-mdash-kpi-main">
        <div className="gd-mdash-kpi-icon" aria-hidden="true">
          <Icon className="h-5 w-5" strokeWidth={1.9} />
        </div>
        <div className="gd-mdash-kpi-body">
          <span className="gd-mdash-kpi-label">{label}</span>
          <strong className="gd-mdash-kpi-value">{value}</strong>
        </div>
      </div>
      {delta || caption ? (
        <div className="gd-mdash-kpi-foot">
          {delta ? (
            <span className={deltaClass}>
              {deltaTone === 'down' ? (
                <ArrowDown className="h-3 w-3" aria-hidden="true" />
              ) : showArrow ? (
                <ArrowUp className="h-3 w-3" aria-hidden="true" />
              ) : null}
              {delta}
            </span>
          ) : null}
          {caption ? <span className="gd-mdash-kpi-sub">{caption}</span> : null}
        </div>
      ) : null}
    </>
  )

  if (to) {
    return (
      <Link to={to} className={`gd-mdash-kpi${toneClass}`}>
        {inner}
      </Link>
    )
  }
  return <div className={`gd-mdash-kpi${toneClass}`}>{inner}</div>
}

/** Smooth cubic-bezier area/line SVG chart. data = [{ label, value }] */
export function ModernAreaChart({
  data = [],
  color = '#2f8f5b',
  formatValue = fmtNpr,
  emptyText = 'No trend data recorded yet.',
  gradientId = 'gdMdashArea',
}) {
  if (!data.length) {
    return <div className="gd-mdash-chart-empty">{emptyText}</div>
  }

  const width = 560
  const height = 210
  const pad = { top: 18, right: 16, bottom: 28, left: 48 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const values = data.map((d) => Number(d.value) || 0)
  const { max, ticks } = buildYTicks(values)

  const pts = data.map((d, i) => ({
    x:
      pad.left +
      (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW),
    y: pad.top + innerH - ((Number(d.value) || 0) / max) * innerH,
    val: Number(d.value) || 0,
    label: d.label,
  }))

  let linePath = `M ${pts[0].x} ${pts[0].y}`
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1]
    const curr = pts[i]
    const cx = (prev.x + curr.x) / 2
    linePath += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`
  }
  const baseY = pad.top + innerH
  const areaPath =
    pts.length > 1
      ? `${linePath} L ${pts[pts.length - 1].x} ${baseY} L ${pts[0].x} ${baseY} Z`
      : ''

  return (
    <div className="gd-mdash-svg-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Trend area chart"
      >
        {ticks.map((val, i) => {
          const y = pad.top + innerH - (val / max) * innerH
          return (
            <g key={i}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                className="gd-mdash-gridline"
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                className="gd-mdash-axis-label"
              >
                {fmtCompact(val)}
              </text>
            </g>
          )
        })}

        {areaPath ? <path d={areaPath} fill={color} fillOpacity="0.14" /> : null}
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {pts.map((p, i) => (
          <g key={`${p.label}-${i}`}>
            <title>{`${p.label}: ${formatValue(p.val)}`}</title>
            <circle
              cx={p.x}
              cy={p.y}
              r={4}
              fill="var(--gd-mdash-card)"
              stroke={color}
              strokeWidth="2.2"
            />
            <text
              x={p.x}
              y={height - 8}
              textAnchor="middle"
              className="gd-mdash-axis-label"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}

/** Crisp multi-color vertical bar SVG chart. data = [{ label, value, color? }] */
export function ModernMultiBarChart({
  data = [],
  formatValue = fmtCompact,
  emptyText = 'No bar data recorded yet.',
  height = 210,
}) {
  if (!data.length) {
    return <div className="gd-mdash-chart-empty">{emptyText}</div>
  }

  const width = 460
  const pad = { top: 18, right: 10, bottom: 32, left: 38 }
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const values = data.map((d) => Number(d.value) || 0)
  const { max, ticks } = buildYTicks(values)
  const gap = Math.max(8, Math.min(20, innerW / (data.length * 4)))
  const barW = Math.max(
    14,
    Math.min(44, (innerW - gap * (data.length - 1)) / data.length)
  )
  const totalBarsW = data.length * barW + (data.length - 1) * gap
  const offsetX = pad.left + Math.max(0, (innerW - totalBarsW) / 2)

  return (
    <div className="gd-mdash-svg-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label="Bar chart"
      >
        {ticks.map((val, i) => {
          const y = pad.top + innerH - (val / max) * innerH
          return (
            <g key={i}>
              <line
                x1={pad.left}
                y1={y}
                x2={width - pad.right}
                y2={y}
                className="gd-mdash-gridline"
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                className="gd-mdash-axis-label"
              >
                {fmtCompact(val)}
              </text>
            </g>
          )
        })}

        {data.map((item, i) => {
          const val = Number(item.value) || 0
          const h = (val / max) * innerH
          const x = offsetX + i * (barW + gap)
          const y = pad.top + innerH - h
          const fill = item.color || DASH_PALETTE[i % DASH_PALETTE.length]
          const shortLabel =
            String(item.label || '').length > 10
              ? `${String(item.label).slice(0, 9)}…`
              : item.label
          return (
            <g key={`${item.label}-${i}`}>
              <title>{`${item.label}: ${formatValue(val)}`}</title>
              <rect
                x={x}
                y={pad.top}
                width={barW}
                height={innerH}
                rx={6}
                fill="var(--gd-mdash-bg)"
              />
              <rect
                x={x}
                y={y}
                width={barW}
                height={val > 0 ? Math.max(4, h) : 0}
                rx={6}
                fill={fill}
              />
              <text
                x={x + barW / 2}
                y={height - 10}
                textAnchor="middle"
                className="gd-mdash-axis-label"
              >
                {shortLabel}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/** Circular progress ring gauge. */
export function ModernRingGauge({
  label,
  subtitle,
  pct = 0,
  color = '#2f8f5b',
}) {
  const safePct = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)))
  const r = 36
  const circ = 2 * Math.PI * r
  const offset = circ - (safePct / 100) * circ

  return (
    <div className="gd-mdash-gauge">
      <div className="gd-mdash-gauge-svg">
        <svg viewBox="0 0 88 88" aria-label={`${label}: ${safePct}%`}>
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="none"
            stroke="var(--gd-mdash-line)"
            strokeWidth="8"
          />
          <circle
            cx="44"
            cy="44"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="gd-mdash-gauge-num">{safePct}%</span>
      </div>
      <strong>{label}</strong>
      {subtitle ? <small>{subtitle}</small> : null}
    </div>
  )
}

/** Multi-segment SVG donut chart with legend & centered total. */
export function ModernDonutChart({
  data = [],
  centerValue,
  centerLabel = 'Total',
  formatValue = fmtNprCompact,
  emptyText = 'No breakdown data yet.',
}) {
  const positive = data.filter((d) => Number(d.value) > 0)
  const total = positive.reduce((sum, d) => sum + (Number(d.value) || 0), 0)

  if (!positive.length || total <= 0) {
    return <div className="gd-mdash-chart-empty">{emptyText}</div>
  }

  const r = 46
  const stroke = 14
  const circ = 2 * Math.PI * r
  let offset = 0

  return (
    <div className="gd-mdash-donut-wrap">
      <div className="gd-mdash-donut-svg">
        <svg viewBox="0 0 120 120" role="img" aria-label={centerLabel}>
          <circle
            cx="60"
            cy="60"
            r={r}
            fill="none"
            stroke="var(--gd-mdash-line)"
            strokeWidth={stroke}
          />
          {positive.map((item, i) => {
            const val = Number(item.value) || 0
            const frac = val / total
            const dash = Math.max(2, frac * circ)
            const currentOffset = offset
            offset += frac * circ
            const color = item.color || DASH_PALETTE[i % DASH_PALETTE.length]
            return (
              <circle
                key={`${item.label}-${i}`}
                cx="60"
                cy="60"
                r={r}
                fill="none"
                stroke={color}
                strokeWidth={stroke}
                strokeDasharray={`${dash} ${circ - dash}`}
                strokeDashoffset={-currentOffset}
              >
                <title>{`${item.label}: ${formatValue(val)} (${Math.round(frac * 100)}%)`}</title>
              </circle>
            )
          })}
        </svg>
        <div className="gd-mdash-donut-center">
          <strong>{centerValue ?? formatValue(total)}</strong>
          <span>{centerLabel}</span>
        </div>
      </div>

      <ul className="gd-mdash-donut-legend">
        {data.map((item, i) => {
          const val = Number(item.value) || 0
          const pct = total > 0 ? Math.round((val / total) * 100) : 0
          const color = item.color || DASH_PALETTE[i % DASH_PALETTE.length]
          return (
            <li key={`${item.label}-${i}`}>
              <span className="gd-mdash-donut-dot" style={{ background: color }} />
              <span className="gd-mdash-donut-name">{item.label}</span>
              <strong>{formatValue(val)}</strong>
              <small>{pct}%</small>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Horizontal comparison bar rows. items = [{ label, value, display, pct, color, icon }] */
export function ModernProgressList({
  items = [],
  emptyText = 'No comparison data yet.',
}) {
  if (!items.length) {
    return <p className="gd-mdash-card-sub">{emptyText}</p>
  }
  const max = Math.max(1, ...items.map((x) => Number(x.value) || 0))
  return (
    <div className="gd-mdash-bars">
      {items.map((item, i) => {
        const color = item.color || DASH_PALETTE[i % DASH_PALETTE.length]
        const widthPct =
          item.pct != null
            ? Math.max(0, Math.min(100, item.pct))
            : Math.round(((Number(item.value) || 0) / max) * 100)
        return (
          <div className="gd-mdash-bar-row" key={`${item.label}-${i}`}>
            <div className="gd-mdash-bar-name">
              <span
                className="gd-mdash-icon-dot"
                style={{ background: color, width: 22, height: 22, fontSize: 10 }}
                aria-hidden="true"
              >
                {item.glyph || String(item.label || '?')[0].toUpperCase()}
              </span>
              <span>{item.label}</span>
            </div>
            <span className="gd-mdash-bar-stat">
              {item.display ?? fmtCompact(item.value)}
              {item.share != null ? <em>{item.share}%</em> : null}
            </span>
            <div className="gd-mdash-bar-track">
              <div
                className="gd-mdash-bar-fill"
                style={{ width: `${Math.max(item.value > 0 ? 4 : 0, widthPct)}%`, background: color }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}
