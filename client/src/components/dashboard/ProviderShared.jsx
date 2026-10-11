import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useSocket } from '../../hooks/useSocket'
import { apiFetch, downloadAuthenticatedFile } from '../../utils/api'
import { StatusBadge } from '../../components/dashboard/DashPrimitives'
import ConfirmDialog from '../ui/ConfirmDialog'
import {
  hasInvoice,
  paymentChipLabel,
  paymentTone,
  refundLabel,
} from '../../utils/paymentDisplay'

function listFrom(data, keys = ['items']) {
  if (!data) return []
  if (Array.isArray(data)) return data
  for (const k of keys) {
    if (Array.isArray(data[k])) return data[k]
  }
  return []
}

function statusKey(b) {
  return String(b.status || 'pending').toLowerCase()
}

function canShow(action, status, booking = null) {
  const paid = String(booking?.paymentStatus || '').toLowerCase() === 'paid'
  if (action === 'accept' || action === 'reject') {
    return ['pending', 'requested'].includes(status)
  }
  if (action === 'checkin') return status === 'confirmed' && paid
  if (action === 'checkout') {
    return (
      paid &&
      ['confirmed', 'checked_in', 'in_progress', 'active', 'accepted', 'ongoing'].includes(
        status
      )
    )
  }
  if (action === 'reschedule') {
    return !['cancelled', 'completed', 'checked_out', 'rejected'].includes(
      status
    )
  }
  return true
}


/** Shared provider booking list with accept/reject/checkin/checkout/reschedule */
export function ProviderBookingsView({
  title = 'Bookings',
  endpoint = '/api/bookings/provider',
  actions = ['accept', 'reject', 'checkin', 'checkout', 'reschedule'],
}) {
  const { token } = useAuth()
  const toast = useToast()
  const [bookings, setBookings] = useState([])
  const [loading, setLoading] = useState(true)
  const [rescheduleId, setRescheduleId] = useState(null)
  const [dates, setDates] = useState({ startDate: '', endDate: '' })
  const [tab, setTab] = useState('all')
  const [meetingEdit, setMeetingEdit] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    let res = await apiFetch(endpoint, { token })
    if (!res.ok) res = await apiFetch('/api/bookings', { token })
    setBookings(res.ok ? listFrom(res.data, ['items', 'bookings']) : [])
    setLoading(false)
  }, [token, endpoint])

  useEffect(() => {
    load()
  }, [load])

  const counts = useMemo(() => {
    const next = { all: bookings.length, pending: 0, confirmed: 0, other: 0 }
    bookings.forEach((b) => {
      const s = statusKey(b)
      if (['pending', 'requested'].includes(s)) next.pending += 1
      else if (s === 'confirmed' || s === 'checked_in') next.confirmed += 1
      else next.other += 1
    })
    return next
  }, [bookings])

  const visible = useMemo(() => {
    if (tab === 'all') return bookings
    if (tab === 'pending') {
      return bookings.filter((b) =>
        ['pending', 'requested'].includes(statusKey(b))
      )
    }
    if (tab === 'confirmed') {
      return bookings.filter((b) =>
        ['confirmed', 'checked_in'].includes(statusKey(b))
      )
    }
    return bookings.filter(
      (b) =>
        !['pending', 'requested', 'confirmed', 'checked_in'].includes(
          statusKey(b)
        )
    )
  }, [bookings, tab])

  const act = async (id, action, body) => {
    const actionPath =
      action === 'checkin'
        ? 'check-in'
        : action === 'checkout'
          ? 'complete'
          : action === 'reschedule'
            ? 'reschedule/respond'
            : action === 'refund'
              ? 'refund/process'
              : action
    const payload =
      action === 'reschedule'
        ? {
            approve: true,
            ...body,
          }
        : body
    let res = await apiFetch(`/api/bookings/${id}/${actionPath}`, {
      method: action === 'meeting-point' ? 'PATCH' : 'POST',
      token,
      body: payload,
    })
    if (!res.ok && action === 'meeting-point') {
      res = await apiFetch(`/api/bookings/${id}/meeting-point`, {
        method: 'PATCH',
        token,
        body: payload,
      })
    }
    if (!res.ok) {
      res = await apiFetch(`/api/bookings/${id}`, {
        method: 'PATCH',
        token,
        body: { action, ...body },
      })
    }
    if (!res.ok) {
      toast.error(res.data?.message || 'Action failed')
      return
    }
    toast.success(res.data?.message || `${action} done`)
    setRescheduleId(null)
    load()
  }

  const downloadInvoice = async (b) => {
    const id = b.id || b._id
    try {
      await downloadAuthenticatedFile(`/api/bookings/${id}/invoice.pdf`, {
        token,
        filename: `${b.invoiceNumber || `booking-${id}`}.pdf`,
      })
    } catch (err) {
      toast.error(err.message || 'Could not download invoice')
    }
  }

  return (
    <div className="gd-htl-book">
      <header className="gd-htl-book-mast">
        <div>
          <h1>{title}</h1>
          <p>Reservation ledger · manage requests and stays</p>
        </div>
        <span style={{ fontSize: 13, fontWeight: 800, color: '#7dbeb8' }}>
          {bookings.length} total
        </span>
      </header>

      <div className="gd-htl-book-tabs" role="tablist">
        {[
          ['all', `All (${counts.all})`],
          ['pending', `Pending (${counts.pending})`],
          ['confirmed', `Active (${counts.confirmed})`],
          ['other', `Other (${counts.other})`],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            className={tab === id ? 'is-on' : ''}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="gd-ops-empty">Loading ledger…</p>
      ) : visible.length === 0 ? (
        <p className="gd-ops-empty">No bookings in this filter.</p>
      ) : (
        <div className="gd-htl-book-ledger">
          {visible.map((b) => {
            const id = b.id || b._id
            const status = statusKey(b)
            return (
              <article key={id} className="gd-htl-book-row">
                <div>
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: 8,
                      alignItems: 'center',
                    }}
                  >
                    <h3>
                      {b.guestName ||
                        b.tourist?.name ||
                        b.touristName ||
                        b.title ||
                        'Booking'}
                    </h3>
                    <StatusBadge status={b.status} />
                    <span className={`gd-pay-chip is-${paymentTone(b)}`}>
                      {paymentChipLabel(b)}
                    </span>
                  </div>
                  <p className="meta">
                    {b.checkIn || b.startDate || b.date
                      ? String(b.checkIn || b.startDate || b.date).slice(0, 10)
                      : '—'}{' '}
                    →{' '}
                    {b.checkOut || b.endDate
                      ? String(b.checkOut || b.endDate).slice(0, 10)
                      : '—'}{' '}
                    · {b.guests || b.participants || 1} guests
                    {b.invoiceNumber ? ` · ${b.invoiceNumber}` : ''}
                    {' · '}
                    NPR {Number(b.totalAmount || 0).toLocaleString()}
                  </p>
                  {b.meetingPoint ? (
                    <p className="meta">Meet: {b.meetingPoint}</p>
                  ) : null}
                  {['accepted', 'confirmed'].includes(status) &&
                  b.paymentStatus !== 'paid' ? (
                    <p className="meta" style={{ color: 'var(--ops-warn, #9a6700)' }}>
                      Waiting for tourist Khalti payment before service delivery
                    </p>
                  ) : null}
                  {b.refundAmount ? (
                    <p className="meta" style={{ color: 'var(--ops-warn)' }}>
                      {refundLabel(b)}: NPR{' '}
                      {Number(b.refundAmount).toLocaleString()}
                    </p>
                  ) : null}
                </div>

                <div className="acts">
                  {hasInvoice(b) ? (
                    <button type="button" onClick={() => downloadInvoice(b)}>
                      Invoice PDF
                    </button>
                  ) : null}
                  {actions.includes('accept') && canShow('accept', status, b) ? (
                    <button
                      type="button"
                      className="primary"
                      onClick={() => act(id, 'accept')}
                    >
                      Accept
                    </button>
                  ) : null}
                  {actions.includes('reject') && canShow('reject', status, b) ? (
                    <button type="button" onClick={() => act(id, 'reject')}>
                      Reject
                    </button>
                  ) : null}
                  {actions.includes('checkin') && canShow('checkin', status, b) ? (
                    <button type="button" onClick={() => act(id, 'checkin')}>
                      Check-in
                    </button>
                  ) : null}
                  {actions.includes('checkout') &&
                  canShow('checkout', status, b) ? (
                    <button type="button" onClick={() => act(id, 'checkout')}>
                      {b.type === 'guide' ? 'Start / Complete' : 'Check-out'}
                    </button>
                  ) : null}
                  {actions.includes('reschedule') &&
                  canShow('reschedule', status, b) ? (
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleId(id)
                        setDates({
                          startDate: String(
                            b.startDate || b.checkIn || ''
                          ).slice(0, 10),
                          endDate: String(b.endDate || b.checkOut || '').slice(
                            0,
                            10
                          ),
                        })
                      }}
                    >
                      Reschedule
                    </button>
                  ) : null}
                  {b.type === 'guide' ? (
                    <button
                      type="button"
                      onClick={() =>
                        setMeetingEdit({
                          id,
                          value: b.meetingPoint || '',
                        })
                      }
                    >
                      Meeting point
                    </button>
                  ) : null}
                  {b.refundStatus === 'pending' ? (
                    <button type="button" onClick={() => act(id, 'refund')}>
                      Mark refund paid
                    </button>
                  ) : null}
                </div>

                {rescheduleId === id ? (
                  <div className="gd-htl-book-resched">
                    <input
                      type="date"
                      value={dates.startDate}
                      onChange={(e) =>
                        setDates((p) => ({ ...p, startDate: e.target.value }))
                      }
                    />
                    <input
                      type="date"
                      value={dates.endDate}
                      onChange={(e) =>
                        setDates((p) => ({ ...p, endDate: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="gd-ops-btn"
                      onClick={() => act(id, 'reschedule', dates)}
                    >
                      Confirm dates
                    </button>
                  </div>
                ) : null}
              </article>
            )
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(meetingEdit)}
        tone="neutral"
        title="Set meeting point"
        message="Travellers see this as the pickup location for the tour."
        inputLabel="Meeting point"
        inputValue={meetingEdit?.value || ''}
        inputPlaceholder="e.g. Thamel, Kathmandu — Hotel Yak entrance"
        requireInput
        confirmLabel="Save"
        onCancel={() => setMeetingEdit(null)}
        onConfirm={(value) => {
          const target = meetingEdit
          setMeetingEdit(null)
          if (target) act(target.id, 'meeting-point', { meetingPoint: value })
        }}
      />
    </div>
  )
}

export function PolicyForm({
  endpoint = '/api/policy',
  title = 'Cancellation policy',
}) {
  const { token } = useAuth()
  const toast = useToast()
  const [freeHours, setFreeHours] = useState('48')
  const [nonRefundHours, setNonRefundHours] = useState('12')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    async function load() {
      const { ok, data } = await apiFetch(endpoint, { token })
      if (ok) {
        const p = data?.cancellationPolicy || data?.policy || {}
        if (typeof p === 'string') {
          setNotes(p)
        } else {
          setFreeHours(String(p.freeCancellationHours ?? 48))
          setNonRefundHours(String(p.nonRefundableWithinHours ?? 12))
          setNotes(p.notes || '')
        }
      }
    }
    load()
  }, [endpoint, token])

  const save = async (e) => {
    e.preventDefault()
    setLoading(true)
    const payload = {
      name: 'Standard policy',
      freeCancellationHours: Number(freeHours) || 48,
      nonRefundableWithinHours: Number(nonRefundHours) || 12,
      notes,
      partialRefundRules: [
        { hoursBeforeStart: 24, refundPercent: 50 },
        { hoursBeforeStart: 12, refundPercent: 25 },
      ],
    }
    const { ok, data } = await apiFetch(endpoint, {
      method: 'PUT',
      token,
      body: payload,
    })
    setLoading(false)
    if (!ok) {
      toast.error(data?.message || 'Could not save policy')
      return
    }
    toast.success(data?.message || 'Policy saved')
  }

  return (
    <div className="gd-htl-policy">
      <header className="gd-htl-policy-mast">
        <h1>{title}</h1>
        <p>Refund timeline shown to guests before they book</p>
      </header>

      <form onSubmit={save} className="gd-htl-policy-timeline">
        <div className="gd-htl-policy-row">
          <section className="gd-htl-policy-stage">
            <span className="gd-htl-policy-step">1</span>
            <div className="card">
              <h2>Free cancellation</h2>
              <p>Full refund if cancelled this many hours before start</p>
              <label className="gd-htl-policy-field">
                <span>Hours before start</span>
                <input
                  type="number"
                  min="0"
                  value={freeHours}
                  onChange={(e) => setFreeHours(e.target.value)}
                />
              </label>
            </div>
          </section>

          <span className="gd-htl-policy-connector" aria-hidden="true" />

          <section className="gd-htl-policy-stage">
            <span className="gd-htl-policy-step">2</span>
            <div className="card">
              <h2>Partial refund window</h2>
              <p>Applied automatically on save</p>
              <ul className="gd-htl-policy-tiers">
                <li>
                  <strong>50%</strong>
                  <span>within 24 hours</span>
                </li>
                <li>
                  <strong>25%</strong>
                  <span>within 12 hours</span>
                </li>
              </ul>
            </div>
          </section>

          <span className="gd-htl-policy-connector" aria-hidden="true" />

          <section className="gd-htl-policy-stage">
            <span className="gd-htl-policy-step">3</span>
            <div className="card">
              <h2>Non-refundable within</h2>
              <p>No refund inside this final window</p>
              <label className="gd-htl-policy-field">
                <span>Hours before start</span>
                <input
                  type="number"
                  min="0"
                  value={nonRefundHours}
                  onChange={(e) => setNonRefundHours(e.target.value)}
                />
              </label>
            </div>
          </section>

          <span className="gd-htl-policy-connector" aria-hidden="true" />

          <section className="gd-htl-policy-stage">
            <span className="gd-htl-policy-step">4</span>
            <div className="card">
              <h2>Guest-facing notes</h2>
              <p>Optional clarification shown with the policy</p>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional notes for guests"
              />
            </div>
          </section>
        </div>

        <div className="gd-htl-policy-save">
          <button type="submit" className="gd-ops-btn" disabled={loading}>
            {loading ? 'Saving…' : 'Save policy'}
          </button>
        </div>
      </form>
    </div>
  )
}

function labelize(key) {
  return key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ')
}

const AN_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const AN_COLORS = ['#3ecf8e','#5b8dee','#f7b731','#fd9644','#fc5c65','#a55eea','#26de81','#2bcbba']

export function AnalyticsView({ endpoint = '/api/analytics' }) {
  const { token } = useAuth()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const { ok, data } = await apiFetch(endpoint, { token })
      setStats(ok ? data?.stats || data : null)
      setLoading(false)
    }
    load()
  }, [endpoint, token])

  if (loading) {
    return (
      <div className="gd-htl-an">
        <p className="gd-ops-empty">Loading analytics...</p>
      </div>
    )
  }

  if (!stats) {
    return (
      <div className="gd-htl-an">
        <header className="gd-htl-an-mast">
          <h1>Analytics</h1>
          <p>Performance scoreboard</p>
        </header>
        <p className="gd-ops-empty">Stats will appear once bookings start coming in.</p>
      </div>
    )
  }

  const scalarEntries = Object.entries(stats).filter(
    ([, v]) => typeof v === 'number' || typeof v === 'string'
  )
  const monthly = Array.isArray(stats.monthly) ? stats.monthly : []
  const breakdowns = Object.entries(stats).filter(
    ([k, v]) => k !== 'monthly' && Array.isArray(v) && v.length > 0 && typeof v[0] === 'object'
  )

  const monthlyBarData = monthly.map((row) => ({
    label: row._id ? AN_MONTHS[(row._id.m || 1) - 1] : (row.month || '?'),
    value: Number(row.count) || 0,
  }))

  const monthlyRevData = monthly
    .filter((r) => Number(r.revenue) > 0)
    .map((row) => ({
      label: row._id ? AN_MONTHS[(row._id.m || 1) - 1] : (row.month || '?'),
      value: Number(row.revenue) || 0,
    }))

  return (
    <div className="gd-htl-an">
      <header className="gd-htl-an-mast">
        <h1>Analytics</h1>
        <p>Performance scoreboard</p>
      </header>

      {/* KPI scorecards */}
      <div className="gd-htl-an-score">
        {scalarEntries.map(([key, value]) => (
          <div key={key}>
            <em>{labelize(key)}</em>
            <strong>
              {typeof value === 'number' && /revenue|amount|price/i.test(key)
                ? `NPR ${Number(value).toLocaleString()}`
                : value}
            </strong>
          </div>
        ))}
      </div>

      {/* Charts */}
      {monthlyBarData.length > 0 && (
        <div className="gd-htl-an-charts">
          <section className="gd-htl-an-chart-panel">
            <h2>Monthly Bookings</h2>
            <p className="gd-htl-an-chart-sub">Volume trend</p>
            <AnBarChart data={monthlyBarData} color="#3ecf8e" />
          </section>
          {monthlyRevData.length > 0 && (
            <section className="gd-htl-an-chart-panel">
              <h2>Revenue Trend</h2>
              <p className="gd-htl-an-chart-sub">Earnings by month</p>
              <AnLineChart data={monthlyRevData} color="#5b8dee" />
            </section>
          )}
        </div>
      )}

      {/* Breakdown tables as hbars */}
      {breakdowns.map(([key, rows]) => {
        const maxVal = Math.max(1, ...rows.map((r) => Number(r.count) || 0))
        return (
          <section key={key} className="gd-htl-an-section">
            <h2>{labelize(key)}</h2>
            <div className="gd-htl-an-breakdown">
              {rows.slice(0, 8).map((row, i) => {
                const label =
                  row.name ||
                  (typeof row._id === 'string'
                    ? row._id
                    : row._id
                      ? JSON.stringify(row._id)
                      : `Item ${i + 1}`)
                const val = Number(row.count) || 0
                const pct = Math.max(4, Math.round((val / maxVal) * 100))
                const color = AN_COLORS[i % AN_COLORS.length]
                return (
                  <div className="gd-htl-an-bd-row" key={i}>
                    <span className="gd-htl-an-bd-label">{label}</span>
                    <div className="gd-htl-an-bd-track">
                      <span style={{ width: `${pct}%`, background: color }} />
                    </div>
                    <strong>{val}</strong>
                  </div>
                )
              })}
            </div>
          </section>
        )
      })}
    </div>
  )
}

function AnBarChart({ data = [], color = '#3ecf8e', height = 120 }) {
  if (!data.length) return null
  const max = Math.max(1, ...data.map((d) => d.value))
  const pad = { top: 6, right: 4, bottom: 22, left: 28 }
  const totalW = Math.max(200, data.length * 38)
  const innerW = totalW - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const gap = 5
  const barW = Math.max(8, (innerW - gap * (data.length - 1)) / data.length)
  return (
    <div className="gd-htl-an-svg-chart">
      <svg viewBox={`0 0 ${totalW} ${height}`} preserveAspectRatio="xMidYMid meet">
        {data.map((entry, i) => {
          const h = (entry.value / max) * innerH
          const x = pad.left + i * (barW + gap)
          const y = pad.top + innerH - h
          return (
            <g key={i}>
              <title>{`${entry.label}: ${entry.value}`}</title>
              <rect
                x={x} y={y} width={barW}
                height={Math.max(entry.value > 0 ? 2 : 0, h)}
                rx={2} fill={color} opacity={0.85}
              />
              <text
                x={x + barW / 2} y={height - 5}
                textAnchor="middle"
                style={{ fontSize: '8px', fill: 'var(--ops-muted, #64748b)' }}
              >{entry.label}</text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function AnLineChart({ data = [], color = '#5b8dee', height = 120 }) {
  if (!data.length) return null
  const max = Math.max(1, ...data.map((d) => d.value))
  const pad = { top: 8, right: 10, bottom: 22, left: 32 }
  const totalW = Math.max(200, data.length * 38)
  const innerW = totalW - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const pts = data.map((d, i) => ({
    x: pad.left + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW),
    y: pad.top + innerH - (d.value / max) * innerH,
    val: d.value,
    label: d.label,
  }))
  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${pad.top + innerH} L ${pts[0].x} ${pad.top + innerH} Z`
  return (
    <div className="gd-htl-an-svg-chart">
      <svg viewBox={`0 0 ${totalW} ${height}`} preserveAspectRatio="xMidYMid meet">
        <path d={areaPath} fill={color} fillOpacity="0.06" />
        <path d={linePath} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
        {pts.map((p, i) => (
          <g key={i}>
            <title>{`${p.label}: NPR ${p.val.toLocaleString()}`}</title>
            <circle cx={p.x} cy={p.y} r={3} fill={color} />
            <text
              x={p.x} y={height - 5}
              textAnchor="middle"
              style={{ fontSize: '8px', fill: 'var(--ops-muted, #64748b)' }}
            >{p.label}</text>
          </g>
        ))}
      </svg>
    </div>
  )
}

export function ProviderChatView() {
  const { token, user } = useAuth()
  const { getSocket, connected } = useSocket(token)
  const [searchParams, setSearchParams] = useSearchParams()
  const [conversations, setConversations] = useState([])
  const [activeId, setActiveId] = useState(null)
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')

  const requestedId = searchParams.get('conversation')

  useEffect(() => {
    async function load() {
      const { ok, data } = await apiFetch('/api/chat/conversations', { token })
      const list = ok ? listFrom(data, ['items', 'conversations']) : []
      setConversations(list)
      if (requestedId) {
        const match = list.find(
          (c) => String(c.id || c._id) === String(requestedId)
        )
        if (match) {
          setActiveId(match.id || match._id)
          return
        }
      }
      setActiveId((prev) => {
        if (
          prev &&
          list.some((c) => String(c.id || c._id) === String(prev))
        ) {
          return prev
        }
        return list[0] ? list[0].id || list[0]._id : null
      })
    }
    load()
  }, [token, requestedId])

  const selectConversation = (id) => {
    setActiveId(id)
    if (id) {
      setSearchParams({ conversation: String(id) }, { replace: true })
    }
  }

  useEffect(() => {
    if (!activeId) return undefined
    let cancelled = false
    async function load() {
      const { ok, data } = await apiFetch(
        `/api/chat/conversations/${activeId}/messages`,
        { token }
      )
      if (!cancelled) {
        setMessages(ok ? listFrom(data, ['items', 'messages']) : [])
      }
    }
    load()

    const socket = getSocket()
    if (socket) {
      socket.emit('chat:join', activeId)
      const onMsg = (payload) => {
        if (String(payload.conversationId) !== String(activeId)) return
        const m = payload.message
        setMessages((prev) => {
          if (
            prev.some((x) => String(x._id || x.id) === String(m._id || m.id))
          ) {
            return prev
          }
          return [...prev, m]
        })
      }
      socket.on('chat:message', onMsg)
      return () => {
        cancelled = true
        socket.emit('chat:leave', activeId)
        socket.off('chat:message', onMsg)
      }
    }
    return () => {
      cancelled = true
    }
  }, [activeId, token, connected, getSocket])

  const send = async (e) => {
    e.preventDefault()
    if (!text.trim() || !activeId) return
    const body = text.trim()
    setText('')
    const { ok, data } = await apiFetch(
      `/api/chat/conversations/${activeId}/messages`,
      {
        method: 'POST',
        token,
        body: { body },
      }
    )
    if (ok) {
      const m = data?.message || {
        id: Date.now(),
        body,
        mine: true,
        createdAt: new Date().toISOString(),
      }
      setMessages((prev) => {
        if (prev.some((x) => String(x._id || x.id) === String(m._id || m.id))) {
          return prev
        }
        return [...prev, { ...m, mine: true }]
      })
    }
  }

  const isMine = (m) =>
    m.mine ||
    m.fromMe ||
    String(m.sender) === String(user?.id) ||
    String(m.sender?._id) === String(user?.id)

  const guestName = (c) =>
    c.tourist?.name || c.title || c.participantName || 'Guest'

  const guestProfileHref = (c) => {
    const t = c.tourist
    if (!t) return null
    const tid = typeof t === 'object' ? t._id || t.id : t
    if (!tid) return null
    return `/travellers/${tid}`
  }

  const filtered = search.trim()
    ? conversations.filter((c) =>
        guestName(c).toLowerCase().includes(search.trim().toLowerCase())
      )
    : conversations

  const active = conversations.find(
    (c) => String(c.id || c._id) === String(activeId)
  )
  const activeGuestTo = active ? guestProfileHref(active) : null
  const activeGuestName = active ? guestName(active) : ''

  return (
    <div className="gd-htl-msg">
      <header className="gd-htl-msg-mast">
        <div>
          <h1>Messages</h1>
          <p>
            {connected ? 'Live concierge inbox connected' : 'Chat with travellers'}
          </p>
        </div>
      </header>

      {conversations.length === 0 ? (
        <p className="gd-ops-empty">Guest chats will show here.</p>
      ) : (
        <div className="gd-htl-msg-shell">
          <aside className="gd-htl-msg-rail">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search guests…"
            />
            <div className="gd-htl-msg-rail-list">
              {filtered.map((c) => {
                const id = c.id || c._id
                const unread = c.providerUnread || c.unread || 0
                const toGuest = guestProfileHref(c)
                const name = guestName(c)
                return (
                  <div
                    key={id}
                    className={`gd-htl-msg-item${
                      String(activeId) === String(id) ? ' is-on' : ''
                    }`}
                  >
                    <button type="button" onClick={() => selectConversation(id)}>
                      {name}
                      {unread > 0 ? (
                        <span
                          style={{
                            marginLeft: 8,
                            background: 'var(--ops-mark)',
                            color: '#fff',
                            borderRadius: 999,
                            padding: '1px 6px',
                            fontSize: 10,
                          }}
                        >
                          {unread}
                        </span>
                      ) : null}
                    </button>
                    {toGuest ? (
                      <Link
                        to={toGuest}
                        style={{
                          fontSize: 11,
                          fontWeight: 800,
                          padding: '0 8px',
                          color: 'var(--ops-mark)',
                        }}
                      >
                        Profile
                      </Link>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </aside>

          <section className="gd-htl-msg-thread">
            {active ? (
              <div className="gd-htl-msg-thread-head">
                {activeGuestTo ? (
                  <Link to={activeGuestTo}>{activeGuestName}</Link>
                ) : (
                  <h2>{activeGuestName}</h2>
                )}
                {activeGuestTo ? (
                  <Link
                    to={activeGuestTo}
                    className="gd-ops-btn"
                    style={{ height: 32, padding: '0 12px', fontSize: 12 }}
                  >
                    View profile
                  </Link>
                ) : null}
              </div>
            ) : null}

            <div className="gd-htl-msg-stream">
              {messages.map((m) => {
                const mine = isMine(m)
                return (
                  <div key={m.id || m._id || m.createdAt}>
                    <div
                      className={`gd-htl-msg-bubble${mine ? ' is-mine' : ''}`}
                    >
                      {m.text || m.message || m.body}
                    </div>
                    <p
                      style={{
                        marginTop: 2,
                        fontSize: 11,
                        color: '#7a8694',
                        textAlign: mine ? 'right' : 'left',
                      }}
                    >
                      {formatChatTime(m.createdAt)}
                      {mine ? (
                        <>
                          {' · '}
                          {m.readAt ? 'Seen' : 'Sent'}
                        </>
                      ) : null}
                    </p>
                  </div>
                )
              })}
            </div>

            <form onSubmit={send} className="gd-htl-msg-compose">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Reply…"
              />
              <button type="submit">Send</button>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
