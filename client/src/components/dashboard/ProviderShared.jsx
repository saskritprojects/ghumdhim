import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { useSocket } from '../../hooks/useSocket'
import { apiFetch, downloadAuthenticatedFile } from '../../utils/api'
import { StatusBadge } from '../../components/dashboard/DashPrimitives'
import ConfirmDialog from '../ui/ConfirmDialog'
import PaymentDeadline from '../bookings/PaymentDeadline'
import './providerChat.css'
import {
  hasInvoice,
  paymentChipLabel,
  paymentTone,
  refundLabel,
} from '../../utils/paymentDisplay'
import { bookingDisplayName } from '../../utils/bookingDisplayName'
import CancellationPolicyEditor from '../ui/CancellationPolicyEditor'
import {
  emptyPolicyForm,
  formToPolicy,
  policyToForm,
  validatePolicyForm,
} from '../../utils/cancellationPolicyForm'

function listFrom(data, keys = ['items']) {
  if (!data) return []
  if (Array.isArray(data)) return data
  for (const k of keys) {
    if (Array.isArray(data[k])) return data[k]
  }
  return []
}

function formatChatTime(value) {
  if (!value) return ''
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function travellerProfileHref(booking) {
  const tourist = booking?.tourist
  const id =
    (tourist && typeof tourist === 'object'
      ? tourist._id || tourist.id
      : tourist) ||
    booking?.touristId ||
    booking?.user
  return id ? `/travellers/${id}` : null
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
  const [busy, setBusy] = useState({ id: '', action: '' })

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    let res = await apiFetch(endpoint, { token })
    if (!res.ok) res = await apiFetch('/api/bookings', { token })
    setBookings(res.ok ? listFrom(res.data, ['items', 'bookings']) : [])
    setLoading(false)
  }, [token, endpoint])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const refresh = () => load(true)
    window.addEventListener('gd:bookings-updated', refresh)
    return () => window.removeEventListener('gd:bookings-updated', refresh)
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

  const actionErrorMessage = (data) => {
    const message = String(data?.message || '').trim()
    if (!message || /<!DOCTYPE html>|<html/i.test(message)) return 'Action failed'
    return message
  }

  const act = async (id, action, body) => {
    if (busy.id) return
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
    setBusy({ id: String(id), action })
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
      setBusy({ id: '', action: '' })
      toast.error(actionErrorMessage(res.data))
      await load(true)
      return
    }
    const nextBooking = res.data?.booking
    if (nextBooking) {
      setBookings((prev) =>
        prev.map((item) =>
          String(item.id || item._id) === String(id)
            ? { ...item, ...nextBooking, status: nextBooking.status || item.status }
            : item
        )
      )
    } else if (action === 'accept' || action === 'reject') {
      setBookings((prev) =>
        prev.map((item) =>
          String(item.id || item._id) === String(id)
            ? {
                ...item,
                status: action === 'reject' ? 'rejected' : 'confirmed',
              }
            : item
        )
      )
    }
    toast.success(res.data?.message || `${action} done`)
    setRescheduleId(null)
    setBusy({ id: '', action: '' })
    load(true)
  }

  const downloadInvoice = async (b) => {
    const id = b.id || b._id
    try {
      await downloadAuthenticatedFile(`/api/bookings/${id}/invoice.pdf`, {
        token,
        filename: `${bookingDisplayName(b)} — ${
          b.invoiceNumber || `booking-${id}`
        }.pdf`,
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
            const rowBusy = String(busy.id) === String(id)
            const profileTo = travellerProfileHref(b)
            const guestLabel =
              b.guestName ||
              b.tourist?.name ||
              b.touristName ||
              b.title ||
              'Booking'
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
                      {profileTo ? (
                        <Link to={profileTo}>{guestLabel}</Link>
                      ) : (
                        guestLabel
                      )}
                    </h3>
                    <StatusBadge status={b.status} />
                    <span className={`gd-pay-chip is-${paymentTone(b)}`}>
                      {paymentChipLabel(b)}
                    </span>
                  </div>
                  <p className="meta">
                    {bookingDisplayName(b)}
                    {' · '}
                    {b.checkIn || b.startDate || b.date
                      ? `${String(b.checkIn || b.startDate || b.date).slice(0, 10)}${
                          b.timeSlot ? ` ${b.timeSlot}` : ''
                        }`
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
                  <PaymentDeadline booking={b} provider />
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
                  {profileTo ? (
                    <Link to={profileTo}>View profile</Link>
                  ) : null}
                  {hasInvoice(b) ? (
                    <button type="button" onClick={() => downloadInvoice(b)}>
                      Invoice PDF
                    </button>
                  ) : null}
                  {actions.includes('accept') && canShow('accept', status, b) ? (
                    <button
                      type="button"
                      className="primary"
                      disabled={Boolean(busy.id)}
                      onClick={() => act(id, 'accept')}
                    >
                      {rowBusy && busy.action === 'accept'
                        ? 'Accepting…'
                        : 'Accept'}
                    </button>
                  ) : null}
                  {actions.includes('reject') && canShow('reject', status, b) ? (
                    <button
                      type="button"
                      disabled={Boolean(busy.id)}
                      onClick={() => act(id, 'reject')}
                    >
                      {rowBusy && busy.action === 'reject'
                        ? 'Rejecting…'
                        : 'Reject'}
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
  pagePrefix = 'gd-htl-policy',
  editorPrefix = 'gd-htl-policy-edit',
}) {
  const { token } = useAuth()
  const toast = useToast()
  const [policy, setPolicy] = useState(emptyPolicyForm)
  const [ready, setReady] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    async function load() {
      setReady(false)
      const { ok, data } = await apiFetch(endpoint, { token })
      if (ok) {
        const p = data?.cancellationPolicy || data?.policy || {}
        if (typeof p === 'string') {
          setPolicy({ ...emptyPolicyForm(), notes: p })
        } else {
          setPolicy(policyToForm(p))
        }
      }
      setReady(true)
    }
    load()
  }, [endpoint, token])

  const save = async (e) => {
    e.preventDefault()
    const policyError = validatePolicyForm(policy)
    if (policyError) {
      toast.error(policyError)
      return
    }
    setSaving(true)
    const { ok, data } = await apiFetch(endpoint, {
      method: 'PUT',
      token,
      body: formToPolicy(policy),
    })
    setSaving(false)
    if (!ok) {
      toast.error(data?.message || 'Could not save policy')
      return
    }
    toast.success(data?.message || 'Policy saved')
    if (data?.cancellationPolicy) setPolicy(policyToForm(data.cancellationPolicy))
  }

  return (
    <div className={pagePrefix}>
      <header
        className={
          pagePrefix === 'gd-prov-policy'
            ? 'gd-guide-bookings-mast'
            : `${pagePrefix}-mast`
        }
      >
        <div>
          {pagePrefix === 'gd-prov-policy' ? (
            <span className="gd-guide-bookings-kicker">Policy</span>
          ) : null}
          <h1>{title}</h1>
          <p>Edit free cancellation, each partial refund window, and the non-refundable cutoff</p>
        </div>
      </header>

      {!ready ? (
        <p className={`${pagePrefix}-loading`}>Loading policy…</p>
      ) : (
        <form onSubmit={save} className={`${pagePrefix}-body`}>
          <CancellationPolicyEditor
            prefix={editorPrefix}
            value={policy}
            onChange={setPolicy}
          />
          <div className={`${pagePrefix}-save`}>
            <button type="submit" className="gd-ops-btn" disabled={saving}>
              {saving ? 'Saving…' : 'Save policy'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

function labelize(key) {
  return key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ')
}

const AN_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const AN_COLORS = ['#3ecf8e','#5b8dee','#f7b731','#fd9644','#fc5c65','#a55eea','#26de81','#2bcbba']

const EMPTY_ANALYTICS = {
  '/api/guide/analytics': {
    bookings: 0,
    completed: 0,
    pending: 0,
    revenue: 0,
    rating: 0,
    availableDays: 0,
  },
  '/api/hotel/analytics': {
    totalBookings: 0,
    confirmed: 0,
    completed: 0,
    pending: 0,
    revenue: 0,
    rating: 0,
    rooms: 0,
    occupancy: 0,
  },
}

function lastSixMonthSkeleton() {
  const now = new Date()
  return Array.from({ length: 6 }, (_, idx) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1)
    return {
      _id: { y: date.getFullYear(), m: date.getMonth() + 1 },
      count: 0,
      revenue: 0,
    }
  })
}

function mergeMonthly(monthly) {
  const skeleton = lastSixMonthSkeleton()
  const byMonth = new Map()
  for (const row of Array.isArray(monthly) ? monthly : []) {
    if (row?._id?.y && row?._id?.m) {
      byMonth.set(`${row._id.y}-${row._id.m}`, row)
    }
  }
  return skeleton.map((slot) => {
    const hit = byMonth.get(`${slot._id.y}-${slot._id.m}`)
    if (!hit) return slot
    return {
      ...slot,
      count: Number(hit.count) || 0,
      revenue: Number(hit.revenue) || 0,
    }
  })
}

export function AnalyticsView({ endpoint = '/api/analytics' }) {
  const { token } = useAuth()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      setLoading(true)
      const { ok, data } = await apiFetch(endpoint, { token })
      setStats(ok ? data?.stats || data || {} : {})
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

  const merged = {
    ...(EMPTY_ANALYTICS[endpoint] || { bookings: 0, revenue: 0 }),
    ...(stats && typeof stats === 'object' ? stats : {}),
  }

  const scalarEntries = Object.entries(merged).filter(
    ([key, v]) =>
      key !== 'monthly' &&
      (typeof v === 'number' || typeof v === 'string')
  )
  const monthly = mergeMonthly(merged.monthly)
  const breakdowns = Object.entries(merged).filter(
    ([k, v]) => k !== 'monthly' && Array.isArray(v) && v.length > 0 && typeof v[0] === 'object'
  )

  const monthlyBarData = monthly.map((row) => ({
    label: row._id ? AN_MONTHS[(row._id.m || 1) - 1] : (row.month || '?'),
    value: Number(row.count) || 0,
  }))

  const monthlyRevData = monthly.map((row) => ({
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

      {/* Charts stay visible even when every value is zero */}
      <div className="gd-htl-an-charts">
        <section className="gd-htl-an-chart-panel">
          <h2>Monthly Bookings</h2>
          <p className="gd-htl-an-chart-sub">Volume trend</p>
          <AnBarChart data={monthlyBarData} color="#3ecf8e" />
        </section>
        <section className="gd-htl-an-chart-panel">
          <h2>Revenue Trend</h2>
          <p className="gd-htl-an-chart-sub">Earnings by month</p>
          <AnLineChart data={monthlyRevData} color="#5b8dee" />
        </section>
      </div>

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
                const pct = val > 0 ? Math.max(4, Math.round((val / maxVal) * 100)) : 0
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
  const rows = data.length ? data : lastSixMonthSkeleton().map((row) => ({
    label: AN_MONTHS[(row._id.m || 1) - 1],
    value: 0,
  }))
  const max = Math.max(1, ...rows.map((d) => d.value))
  const pad = { top: 6, right: 4, bottom: 22, left: 28 }
  const totalW = Math.max(200, rows.length * 38)
  const innerW = totalW - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const gap = 5
  const barW = Math.max(8, (innerW - gap * (rows.length - 1)) / rows.length)
  return (
    <div className="gd-htl-an-svg-chart">
      <svg viewBox={`0 0 ${totalW} ${height}`} preserveAspectRatio="xMidYMid meet">
        {rows.map((entry, i) => {
          const h = (entry.value / max) * innerH
          const x = pad.left + i * (barW + gap)
          const y = pad.top + innerH - h
          return (
            <g key={i}>
              <title>{`${entry.label}: ${entry.value}`}</title>
              <rect
                x={x}
                y={pad.top}
                width={barW}
                height={innerH}
                rx={2}
                fill={color}
                opacity={0.12}
              />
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
  const rows = data.length ? data : lastSixMonthSkeleton().map((row) => ({
    label: AN_MONTHS[(row._id.m || 1) - 1],
    value: 0,
  }))
  const max = Math.max(1, ...rows.map((d) => d.value))
  const pad = { top: 8, right: 10, bottom: 22, left: 32 }
  const totalW = Math.max(200, rows.length * 38)
  const innerW = totalW - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const pts = rows.map((d, i) => ({
    x: pad.left + (rows.length === 1 ? innerW / 2 : (i / (rows.length - 1)) * innerW),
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

export function ProviderChatView({ showHeader = true, headerVariant = 'default' }) {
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
        window.dispatchEvent(new Event('gd:sidebar-updated'))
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
        load()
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
    String(c.tourist?.name || c.title || c.participantName || 'Guest')

  const guestProfileHref = (c) => {
    const t = c.tourist
    if (!t) return null
    const tid = typeof t === 'object' ? t._id || t.id : t
    if (!tid) return null
    return `/travellers/${tid}`
  }

  const listingMeta = (c) => {
    if (c.package) {
      return {
        kind: 'Package',
        tone: 'package',
        name: c.package.name || 'Package',
        location: c.package.location || '',
        href: c.package.slug ? `/packages/${c.package.slug}` : '/packages',
      }
    }
    if (c.activity) {
      return {
        kind: 'Activity',
        tone: 'activity',
        name: c.activity.name || 'Activity',
        location: c.activity.location || '',
        href: c.activity.slug ? `/activities/${c.activity.slug}` : '/activities',
      }
    }
    if (c.hotel) {
      return {
        kind: 'Hotel',
        tone: 'hotel',
        name: c.hotel.name || 'Hotel',
        location: c.hotel.location || '',
        href: c.hotel.slug ? `/hotels/${c.hotel.slug}` : '/hotels',
      }
    }
    if (c.guide) {
      return {
        kind: 'Guide',
        tone: 'guide',
        name: c.guide.name || 'Guide',
        location: c.guide.location || '',
        href: c.guide.slug ? `/guides/${c.guide.slug}` : '/guides',
      }
    }
    return null
  }

  const query = search.trim().toLowerCase()
  const filtered = query
    ? conversations.filter((c) => {
        const meta = listingMeta(c)
        return (
          guestName(c).toLowerCase().includes(query) ||
          String(meta?.kind || '').toLowerCase().includes(query) ||
          String(meta?.name || '').toLowerCase().includes(query)
        )
      })
    : conversations

  const active = conversations.find(
    (c) => String(c.id || c._id) === String(activeId)
  )
  const activeGuestTo = active ? guestProfileHref(active) : null
  const activeGuestName = active ? guestName(active) : ''
  const activeListing = active ? listingMeta(active) : null

  return (
    <div className="gd-provider-chat">
      {showHeader ? (
        <header
          className={`gd-provider-chat-mast${
            headerVariant === 'bookings' ? ' gd-provider-chat-mast--bookings' : ''
          }`}
        >
          <div>
            <h1 className="gd-provider-chat-mast-title">Messages</h1>
            <p className="gd-provider-chat-mast-sub">
              {connected ? 'Live concierge inbox connected' : 'Chat with travellers'}
            </p>
          </div>
        </header>
      ) : null}

      {conversations.length === 0 ? (
        <p className="gd-provider-chat-empty">Guest chats will show here.</p>
      ) : (
        <div className="gd-provider-chat-shell">
          <aside className="gd-provider-chat-rail">
            <label className="gd-provider-chat-search">
              <input
                className="gd-provider-chat-search-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search guest, package, activity…"
              />
            </label>
            <div className="gd-provider-chat-list">
              {filtered.length === 0 ? (
                <p className="gd-provider-chat-empty gd-provider-chat-empty--soft">
                  No guests match that search.
                </p>
              ) : (
                filtered.map((c) => {
                  const id = c.id || c._id
                  const unread = c.providerUnread || c.unread || 0
                  const toGuest = guestProfileHref(c)
                  const name = guestName(c)
                  const meta = listingMeta(c)
                  return (
                    <div
                      key={id}
                      className={`gd-provider-chat-item${
                        String(activeId) === String(id)
                          ? ' gd-provider-chat-item--active'
                          : ''
                      }`}
                    >
                      <button
                        type="button"
                        className="gd-provider-chat-item-btn"
                        onClick={() => selectConversation(id)}
                      >
                        <span className="gd-provider-chat-item-copy">
                          <span className="gd-provider-chat-item-top">
                            <span className="gd-provider-chat-item-name">
                              {name}
                            </span>
                            {unread > 0 ? (
                              <span className="gd-provider-chat-unread">
                                {unread}
                              </span>
                            ) : null}
                          </span>
                          {meta ? (
                            <span className="gd-provider-chat-source">
                              <span
                                className={`gd-provider-chat-kind gd-provider-chat-kind--${meta.tone}`}
                              >
                                {meta.kind}
                              </span>
                              <span className="gd-provider-chat-source-name">
                                {meta.name}
                              </span>
                            </span>
                          ) : null}
                        </span>
                      </button>
                      {toGuest ? (
                        <Link
                          to={toGuest}
                          className="gd-provider-chat-item-link"
                        >
                          Profile
                        </Link>
                      ) : null}
                    </div>
                  )
                })
              )}
            </div>
          </aside>

          <section className="gd-provider-chat-thread">
            {active ? (
              <>
                <div className="gd-provider-chat-head">
                  <div className="gd-provider-chat-head-who">
                    {activeGuestTo ? (
                      <Link to={activeGuestTo} className="gd-provider-chat-who">
                        {activeGuestName}
                      </Link>
                    ) : (
                      <h2 className="gd-provider-chat-who">{activeGuestName}</h2>
                    )}
                  </div>
                  {activeGuestTo ? (
                    <Link
                      to={activeGuestTo}
                      className="gd-provider-chat-profile-btn"
                    >
                      View profile
                    </Link>
                  ) : null}
                </div>
                {activeListing ? (
                  <div className="gd-provider-chat-context">
                    <span
                      className={`gd-provider-chat-kind gd-provider-chat-kind--${activeListing.tone}`}
                    >
                      {activeListing.kind}
                    </span>
                    <span className="gd-provider-chat-context-name">
                      {activeListing.name}
                      {activeListing.location
                        ? ` · ${activeListing.location}`
                        : ''}
                    </span>
                    <Link
                      to={activeListing.href}
                      className="gd-provider-chat-context-link"
                    >
                      View {activeListing.kind.toLowerCase()}
                    </Link>
                  </div>
                ) : null}
              </>
            ) : (
              <div className="gd-provider-chat-head">
                <h2 className="gd-provider-chat-who">Pick a guest</h2>
              </div>
            )}

            <div className="gd-provider-chat-stream">
              {!active ? (
                <p className="gd-provider-chat-empty gd-provider-chat-empty--soft">
                  Choose a guest from the list to open the chat.
                </p>
              ) : (Array.isArray(messages) ? messages : []).length === 0 ? (
                <p className="gd-provider-chat-empty gd-provider-chat-empty--soft">
                  No messages yet. Send a reply to start.
                </p>
              ) : (
                (Array.isArray(messages) ? messages : []).map((m) => {
                  const mine = isMine(m)
                  return (
                    <div
                      key={m.id || m._id || m.createdAt}
                      className={`gd-provider-chat-msg-row${
                        mine ? ' gd-provider-chat-msg-row--mine' : ''
                      }`}
                    >
                      <div
                        className={`gd-provider-chat-bubble${
                          mine ? ' gd-provider-chat-bubble--mine' : ''
                        }`}
                      >
                        {m.text || m.message || m.body}
                      </div>
                      <p className="gd-provider-chat-meta">
                        {formatChatTime(m.createdAt)}
                        {mine ? ` · ${m.readAt ? 'Seen' : 'Sent'}` : ''}
                      </p>
                    </div>
                  )
                })
              )}
            </div>

            <form onSubmit={send} className="gd-provider-chat-compose">
              <input
                className="gd-provider-chat-compose-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Reply…"
                disabled={!active}
              />
              <button
                type="submit"
                className="gd-provider-chat-send"
                disabled={!active || !text.trim()}
              >
                Send
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
