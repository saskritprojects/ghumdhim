import { PaymentWindowNotice } from './PaymentDeadline'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CalendarDays, Clock, Minus, Plus, Users, X } from 'lucide-react'
import Button from '../ui/Button'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'

function defaultDate() {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  return d.toISOString().slice(0, 10)
}

function activitySlots(activity) {
  return Array.isArray(activity?.timeSlots)
    ? activity.timeSlots.map((slot) => String(slot || '').trim()).filter(Boolean)
    : []
}

export default function ActivityBookingModal({ open, onClose, activity }) {
  const { token, isAuthenticated, user } = useAuth()
  const location = useLocation()
  const loginHref = `/login?next=${encodeURIComponent(location.pathname + location.search)}`
  const toast = useToast()
  const slots = activitySlots(activity)
  const [form, setForm] = useState({
    date: defaultDate(),
    timeSlot: '',
    participants: 2,
    notes: '',
  })
  const [loading, setLoading] = useState(false)
  const [availability, setAvailability] = useState(null)

  useEffect(() => {
    if (!open) return undefined
    const nextSlots = activitySlots(activity)
    setForm({
      date: defaultDate(),
      timeSlot: nextSlots[0] || '',
      participants: 2,
      notes: '',
    })
    setAvailability(null)
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, activity?._id, onClose])

  const price = Number(activity?.price || 0)
  const listedMax = Number(activity?.maxParticipants)
  const maxP = listedMax > 0 ? listedMax : null
  const estimate = useMemo(
    () => price * Math.max(1, Number(form.participants) || 1),
    [price, form.participants]
  )

  useEffect(() => {
    if (!open || !activity?._id || !form.date || !token) return undefined
    if (slots.length && !form.timeSlot) {
      setAvailability({ ok: false, reason: 'Choose a time slot' })
      return undefined
    }
    let cancelled = false
    async function check() {
      const { ok, data } = await apiFetch('/api/bookings/availability', {
        method: 'POST',
        token,
        body: {
          type: 'activity',
          activityId: activity._id,
          date: form.date,
          timeSlot: form.timeSlot,
          participants: Number(form.participants) || 1,
        },
      })
      if (!cancelled) {
        setAvailability(
          ok
            ? data
            : { ok: false, reason: data?.message || 'Could not check availability' }
        )
      }
    }
    check()
    return () => {
      cancelled = true
    }
  }, [
    open,
    activity?._id,
    form.date,
    form.timeSlot,
    form.participants,
    token,
    slots.length,
  ])

  if (!open || !activity) return null

  const canBook = isAuthenticated && user?.role === 'tourist'
  const slotReady = !slots.length || Boolean(form.timeSlot)
  const canSubmit =
    canBook && slotReady && Boolean(availability) && availability.ok !== false

  const adjustParticipants = (delta) => {
    setForm((p) => ({
      ...p,
      participants: Math.max(
        1,
        maxP
          ? Math.min(maxP, Number(p.participants) + delta)
          : Number(p.participants) + delta
      ),
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!isAuthenticated) {
      toast.info('Log in as a tourist to request a booking')
      return
    }
    if (user?.role !== 'tourist') {
      toast.info('Booking requests are available on tourist accounts')
      return
    }
    if (slots.length && !form.timeSlot) {
      toast.error('Choose a time slot')
      return
    }
    if (availability?.ok === false) {
      toast.error(availability.reason || 'That time is not available')
      return
    }

    setLoading(true)
    try {
      const { ok, data, status } = await apiFetch('/api/bookings', {
        method: 'POST',
        token,
        body: {
          type: 'activity',
          activityId: activity._id,
          date: form.date,
          timeSlot: form.timeSlot,
          participants: Number(form.participants) || 1,
          notes: form.notes.trim(),
        },
      })
      if (!ok) {
        throw new Error(
          data?.message ||
            (status === 404
              ? 'Booking API is not available yet'
              : 'Could not submit booking')
        )
      }
      toast.success(data?.message || 'Booking request submitted')
      onClose?.()
    } catch (err) {
      toast.error(err.message || 'Booking failed')
    } finally {
      setLoading(false)
    }
  }

  const fieldClass =
    'h-9 w-full rounded-lg border border-line bg-panel px-2.5 text-[12px] text-ink outline-none transition focus:border-brand'

  return (
    <div
      className="fixed inset-0 z-[200] flex items-end justify-center p-0 sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-booking-title"
    >
      <button
        type="button"
        aria-label="Close booking dialog"
        className="absolute inset-0 bg-black/55"
        onClick={onClose}
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-line bg-bg shadow-[0_24px_60px_-28px_rgba(26,31,22,0.55)] sm:rounded-2xl">
        <div className="shrink-0 border-b border-line bg-panel px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            {activity.image ? (
              <img
                src={activity.image}
                alt=""
                className="h-10 w-10 shrink-0 rounded-lg object-cover"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand">
                Join activity
              </p>
              <h2
                id="activity-booking-title"
                className="truncate text-[14px] font-bold tracking-tight text-ink"
              >
                {activity.name}
              </h2>
              <p className="truncate text-[11px] text-muted">
                NPR {price.toLocaleString()} / person
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface text-muted transition hover:bg-line hover:text-ink"
              aria-label="Close"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
          {!isAuthenticated ? (
            <div className="rounded-xl border border-line bg-panel p-3.5">
              <p className="text-[13px] font-semibold text-ink">
                Sign in to book
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                Log in as a tourist to request this activity.
              </p>
              <Button to={loginHref} className="mt-3 h-9 w-full text-[13px]">
                Log in to book
              </Button>
            </div>
          ) : user?.role !== 'tourist' ? (
            <div className="rounded-xl border border-line bg-panel p-3.5">
              <p className="text-[13px] font-semibold text-ink">
                Tourist account required
              </p>
              <Button to="/" variant="outline" className="mt-3 h-9 w-full text-[13px]">
                Back to site
              </Button>
            </div>
          ) : (
            <form
              id="activity-booking-form"
              onSubmit={handleSubmit}
              className="space-y-3"
            >
              <section className="rounded-xl border border-line bg-panel p-2.5">
                <label className="flex flex-col gap-1">
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                    <CalendarDays className="h-3 w-3 text-brand" />
                    Date
                  </span>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, date: e.target.value }))
                    }
                    className={fieldClass}
                  />
                </label>

                {slots.length ? (
                  <div className="gd-aslot-pick">
                    <p className="gd-aslot-label">
                      <Clock className="h-3 w-3" />
                      Time slot
                    </p>
                    <div className="gd-aslot-chips">
                      {slots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          className={`gd-aslot-chip ${
                            form.timeSlot === slot ? 'is-on' : ''
                          }`}
                          onClick={() =>
                            setForm((p) => ({ ...p, timeSlot: slot }))
                          }
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-line bg-bg px-2.5 py-1.5">
                  <div>
                    <p className="inline-flex items-center gap-1 text-[12px] font-semibold text-ink">
                      <Users className="h-3 w-3 text-brand" />
                      Participants
                    </p>
                    {maxP ? (
                      <p className="text-[10px] text-muted">Max {maxP}</p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Fewer participants"
                      onClick={() => adjustParticipants(-1)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-panel text-ink transition hover:border-brand hover:text-brand"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="min-w-[2ch] text-center text-[13px] font-bold text-ink">
                      {form.participants}
                    </span>
                    <button
                      type="button"
                      aria-label="More participants"
                      onClick={() => adjustParticipants(1)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-panel text-ink transition hover:border-brand hover:text-brand"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {availability ? (
                  <p
                    className={`gd-aslot-status ${
                      availability.ok === false ? 'is-warn' : 'is-ok'
                    }`}
                  >
                    {availability.ok === false
                      ? availability.reason || 'Not available'
                      : availability.remaining != null
                        ? `${availability.remaining} spots left`
                        : 'Available for this date'}
                  </p>
                ) : null}
              </section>

              <section className="rounded-xl border border-line bg-panel p-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink">
                    Notes
                    <span className="ml-1 font-medium normal-case tracking-normal text-muted">
                      optional
                    </span>
                  </span>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, notes: e.target.value }))
                    }
                    placeholder="Fitness level, pickup, group notes…"
                    className="min-h-[52px] w-full resize-none rounded-lg border border-line bg-panel px-2.5 py-2 text-[12px] text-ink outline-none transition placeholder:text-muted focus:border-brand"
                  />
                </label>
              </section>
            </form>
          )}
        </div>

        {canBook ? (
          <div className="shrink-0 border-t border-line bg-panel px-3.5 py-2.5">
            <div className="mb-2 flex items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  {form.participants} × person
                </p>
                <p className="text-[14px] font-bold tracking-tight text-ink">
                  NPR {estimate.toLocaleString()}
                </p>
              </div>
              <p className="text-right text-[11px] text-muted">
                {activity.duration}
              </p>
            </div>
            <PaymentWindowNotice />
            <Button
              type="submit"
              form="activity-booking-form"
              className="h-9 w-full bg-brand text-[13px] hover:bg-brand-dark"
              disabled={loading || !canSubmit}
            >
              {loading ? 'Sending…' : 'Send booking request'}
            </Button>
            <p className="mt-1.5 text-center text-[10px] text-muted">
              Track in{' '}
              <Link to="/tourist/bookings" className="font-semibold text-brand">
                My Bookings
              </Link>
            </p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
