import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Minus, Plus, Users, X } from 'lucide-react'
import Button from '../ui/Button'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'

function defaultDate() {
  const d = new Date()
  d.setDate(d.getDate() + 7)
  return d.toISOString().slice(0, 10)
}

/**
 * Compact activity booking request modal — date + participants.
 */
export default function ActivityBookingModal({ open, onClose, activity }) {
  const { token, isAuthenticated, user } = useAuth()
  const toast = useToast()
  const [form, setForm] = useState({
    date: defaultDate(),
    participants: 2,
    notes: '',
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    setForm({ date: defaultDate(), participants: 2, notes: '' })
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
  const maxP = Math.max(1, Number(activity?.maxParticipants) || 20)
  const estimate = useMemo(
    () => price * Math.max(1, Number(form.participants) || 1),
    [price, form.participants]
  )

  if (!open || !activity) return null

  const canBook = isAuthenticated && user?.role === 'tourist'

  const adjustParticipants = (delta) => {
    setForm((p) => ({
      ...p,
      participants: Math.min(maxP, Math.max(1, Number(p.participants) + delta)),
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

    setLoading(true)
    try {
      const { ok, data, status } = await apiFetch('/api/bookings', {
        method: 'POST',
        token,
        body: {
          type: 'activity',
          activityId: activity._id,
          date: form.date,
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
    'h-9 w-full rounded-lg border border-[#d9d4c8] bg-white px-2.5 text-[12px] text-[#1a1f16] outline-none transition focus:border-[#2f6b4f]'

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
        className="absolute inset-0 bg-[#1a1f16]/55"
        onClick={onClose}
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-[#e5e0d4] bg-[#f7f4ee] shadow-[0_24px_60px_-28px_rgba(26,31,22,0.55)] sm:rounded-2xl">
        <div className="shrink-0 border-b border-[#e5e0d4] bg-white px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            {activity.image ? (
              <img
                src={activity.image}
                alt=""
                className="h-10 w-10 shrink-0 rounded-lg object-cover"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#2f6b4f]">
                Join activity
              </p>
              <h2
                id="activity-booking-title"
                className="truncate text-[14px] font-bold tracking-tight text-[#1a1f16]"
              >
                {activity.name}
              </h2>
              <p className="truncate text-[11px] text-[#6b6560]">
                NPR {price.toLocaleString()} / person
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#f0ebe3] text-[#6b6560] transition hover:bg-[#e5e0d4] hover:text-[#1a1f16]"
              aria-label="Close"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
          {!isAuthenticated ? (
            <div className="rounded-xl border border-[#e5e0d4] bg-white p-3.5">
              <p className="text-[13px] font-semibold text-[#1a1f16]">
                Sign in to book
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[#6b6560]">
                Log in as a tourist to request this activity.
              </p>
              <Button to="/login" className="mt-3 h-9 w-full text-[13px]">
                Log in to book
              </Button>
            </div>
          ) : user?.role !== 'tourist' ? (
            <div className="rounded-xl border border-[#e5e0d4] bg-white p-3.5">
              <p className="text-[13px] font-semibold text-[#1a1f16]">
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
              <section className="rounded-xl border border-[#e5e0d4] bg-white p-2.5">
                <label className="flex flex-col gap-1">
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6b6560]">
                    <CalendarDays className="h-3 w-3 text-[#2f6b4f]" />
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

                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#e5e0d4] bg-[#faf8f5] px-2.5 py-1.5">
                  <div>
                    <p className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1a1f16]">
                      <Users className="h-3 w-3 text-[#2f6b4f]" />
                      Participants
                    </p>
                    <p className="text-[10px] text-[#6b6560]">Max {maxP}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Fewer participants"
                      onClick={() => adjustParticipants(-1)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#e5e0d4] bg-white text-[#1a1f16] transition hover:border-[#2f6b4f] hover:text-[#2f6b4f]"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="min-w-[2ch] text-center text-[13px] font-bold text-[#1a1f16]">
                      {form.participants}
                    </span>
                    <button
                      type="button"
                      aria-label="More participants"
                      onClick={() => adjustParticipants(1)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#e5e0d4] bg-white text-[#1a1f16] transition hover:border-[#2f6b4f] hover:text-[#2f6b4f]"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </section>

              <section className="rounded-xl border border-[#e5e0d4] bg-white p-2.5">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#1a1f16]">
                    Notes
                    <span className="ml-1 font-medium normal-case tracking-normal text-[#6b6560]">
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
                    className="min-h-[52px] w-full resize-none rounded-lg border border-[#d9d4c8] bg-white px-2.5 py-2 text-[12px] text-[#1a1f16] outline-none transition placeholder:text-[#6b6560] focus:border-[#2f6b4f]"
                  />
                </label>
              </section>
            </form>
          )}
        </div>

        {canBook ? (
          <div className="shrink-0 border-t border-[#e5e0d4] bg-white px-3.5 py-2.5">
            <div className="mb-2 flex items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#6b6560]">
                  {form.participants} × person
                </p>
                <p className="text-[14px] font-bold tracking-tight text-[#1a1f16]">
                  NPR {estimate.toLocaleString()}
                </p>
              </div>
              <p className="text-right text-[11px] text-[#6b6560]">
                {activity.duration}
              </p>
            </div>
            <Button
              type="submit"
              form="activity-booking-form"
              className="h-9 w-full bg-[#2f6b4f] text-[13px] hover:bg-[#265a42]"
              disabled={loading}
            >
              {loading ? 'Sending…' : 'Send booking request'}
            </Button>
            <p className="mt-1.5 text-center text-[10px] text-[#6b6560]">
              Track in{' '}
              <Link to="/tourist/bookings" className="font-semibold text-[#2f6b4f]">
                My Bookings
              </Link>
            </p>
          </div>
        ) : null}
      </div>
    </div>
  )
}
