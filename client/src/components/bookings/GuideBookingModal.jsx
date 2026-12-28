import { PaymentWindowNotice } from './PaymentDeadline'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Minus, Plus, X } from 'lucide-react'
import Button from '../ui/Button'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import AvatarImage from '../ui/AvatarImage'

function defaultDates() {
  const start = new Date()
  start.setDate(start.getDate() + 7)
  const end = new Date(start)
  end.setDate(end.getDate() + 2)
  const fmt = (d) => d.toISOString().slice(0, 10)
  return { startDate: fmt(start), endDate: fmt(end) }
}

function daysBetween(start, end) {
  const a = new Date(start)
  const b = new Date(end)
  const ms = b.getTime() - a.getTime()
  if (!Number.isFinite(ms) || ms <= 0) return 0
  return Math.round(ms / (1000 * 60 * 60 * 24))
}

/**
 * Compact guide booking request modal.
 */
export default function GuideBookingModal({ open, onClose, guide }) {
  const { token, isAuthenticated, user } = useAuth()
  const toast = useToast()
  const defaults = defaultDates()
  const [form, setForm] = useState({
    startDate: defaults.startDate,
    endDate: defaults.endDate,
    notes: '',
  })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return undefined
    const next = defaultDates()
    setForm({
      startDate: next.startDate,
      endDate: next.endDate,
      notes: '',
    })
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
  }, [open, guide?._id, onClose])

  const dailyRate = Number(guide?.dailyRate || 0)
  const days = daysBetween(form.startDate, form.endDate)
  const estimate = useMemo(
    () => (days > 0 ? dailyRate * days : dailyRate),
    [days, dailyRate]
  )

  if (!open || !guide) return null

  const canBook = isAuthenticated && user?.role === 'tourist'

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
    if (days <= 0) {
      toast.error('End date must be after start date')
      return
    }

    setLoading(true)
    try {
      const { ok, data, status } = await apiFetch('/api/bookings', {
        method: 'POST',
        token,
        body: {
          type: 'guide',
          guideId: guide._id,
          startDate: form.startDate,
          endDate: form.endDate,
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

  const shiftEnd = (delta) => {
    setForm((p) => {
      const start = new Date(p.startDate)
      const end = new Date(p.endDate)
      end.setDate(end.getDate() + delta)
      if (end <= start) {
        end.setTime(start.getTime())
        end.setDate(end.getDate() + 1)
      }
      return { ...p, endDate: end.toISOString().slice(0, 10) }
    })
  }

  return (
    <div
      className="fixed inset-0 z-[200] flex items-end justify-center p-0 sm:items-center sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-booking-title"
    >
      <button
        type="button"
        aria-label="Close booking dialog"
        className="absolute inset-0 bg-[#0f1a28]/50"
        onClick={onClose}
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-xl border border-line bg-bg shadow-[0_20px_56px_-28px_rgba(15,26,40,0.55)] sm:rounded-xl">
        <div className="shrink-0 border-b border-line bg-panel px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <AvatarImage
              src={guide.image}
              name={guide.name}
              className="h-10 w-10 shrink-0 rounded-full object-cover object-top"
            />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-brand">
                Book a guide
              </p>
              <h2
                id="guide-booking-title"
                className="truncate text-[14px] font-bold tracking-tight text-ink"
              >
                {guide.name}
              </h2>
              <p className="truncate text-[11px] text-muted">
                NPR {dailyRate.toLocaleString()} / day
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
              <p className="text-[13px] font-semibold text-ink">Sign in to book</p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                Log in as a tourist to request this guide.
              </p>
              <Button to="/login" className="mt-3 h-9 w-full text-[13px]">
                Log in to book
              </Button>
            </div>
          ) : user?.role !== 'tourist' ? (
            <div className="rounded-xl border border-line bg-panel p-3.5">
              <p className="text-[13px] font-semibold text-ink">
                Tourist account required
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                Booking requests are available on tourist accounts.
              </p>
              <Button to="/" variant="outline" className="mt-3 h-9 w-full text-[13px]">
                Back to site
              </Button>
            </div>
          ) : (
            <form
              id="guide-booking-form"
              onSubmit={handleSubmit}
              className="space-y-3"
            >
              <section className="rounded-xl border border-line bg-panel p-2.5">
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-ink">
                  Dates
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted">
                      <CalendarDays className="h-3 w-3 text-brand" />
                      Start
                    </span>
                    <input
                      type="date"
                      required
                      value={form.startDate}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, startDate: e.target.value }))
                      }
                      className={fieldClass}
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted">
                      <CalendarDays className="h-3 w-3 text-brand" />
                      End
                    </span>
                    <input
                      type="date"
                      required
                      value={form.endDate}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, endDate: e.target.value }))
                      }
                      className={fieldClass}
                    />
                  </label>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-line bg-subtle px-2.5 py-1.5">
                  <div>
                    <p className="text-[12px] font-semibold text-ink">Days</p>
                    <p className="text-[10px] text-muted">Adjust end date</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Fewer days"
                      onClick={() => shiftEnd(-1)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-panel text-ink transition hover:border-brand hover:text-brand"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="min-w-[2ch] text-center text-[13px] font-bold text-ink">
                      {Math.max(days, 1)}
                    </span>
                    <button
                      type="button"
                      aria-label="More days"
                      onClick={() => shiftEnd(1)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-panel text-ink transition hover:border-brand hover:text-brand"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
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
                    placeholder="Trail, language preference, group size…"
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
                  {days > 0 ? `${days} day${days === 1 ? '' : 's'}` : 'Estimate'}
                </p>
                <p className="text-[14px] font-bold tracking-tight text-ink">
                  NPR {estimate.toLocaleString()}
                </p>
              </div>
              <p className="text-right text-[11px] text-muted">
                {guide.specialization}
              </p>
            </div>
            <PaymentWindowNotice />
            <Button
              type="submit"
              form="guide-booking-form"
              className="h-9 w-full text-[13px]"
              disabled={loading}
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
