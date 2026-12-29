import { PaymentWindowNotice } from './PaymentDeadline'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  BedDouble,
  CalendarDays,
  Check,
  Minus,
  Plus,
  Users,
  X,
} from 'lucide-react'
import Button from '../ui/Button'
import { OfferFlag } from '../hotels/OfferPrice'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import StayDateCalendar, {
  blockedStayKeys,
  rangeHitsBlocked,
  toStayDayKey,
} from './StayDateCalendar'

function defaultDates() {
  const start = new Date()
  start.setDate(start.getDate() + 7)
  const end = new Date(start)
  end.setDate(end.getDate() + 2)
  const fmt = (d) => d.toISOString().slice(0, 10)
  return { startDate: fmt(start), endDate: fmt(end) }
}

function nightsBetween(start, end) {
  const a = new Date(start)
  const b = new Date(end)
  const ms = b.getTime() - a.getTime()
  if (!Number.isFinite(ms) || ms <= 0) return 0
  return Math.round(ms / (1000 * 60 * 60 * 24))
}

function roomTypeLabel(room) {
  const type = String(room?.type || '').trim()
  if (type && !/^double$/i.test(type)) return type
  const name = String(room?.name || '')
  if (/deluxe/i.test(name)) return 'Deluxe'
  if (/standard/i.test(name)) return 'Standard'
  return name.replace(/\s*room\s*/i, '').trim() || type || 'Room'
}

/**
 * Compact hotel booking request modal.
 */
export default function BookingRequestModal({
  open,
  onClose,
  hotel,
  initialRoomId = '',
}) {
  const { token, isAuthenticated, user } = useAuth()
  const location = useLocation()
  const loginHref = `/login?next=${encodeURIComponent(location.pathname + location.search)}`
  const toast = useToast()
  const rooms = hotel?.rooms || []
  const defaults = defaultDates()
  const [form, setForm] = useState({
    startDate: defaults.startDate,
    endDate: defaults.endDate,
    guests: 2,
    notes: '',
    roomId: rooms[0]?._id || '',
  })
  const [loading, setLoading] = useState(false)
  const [datePicker, setDatePicker] = useState('')

  useEffect(() => {
    if (!open) return undefined
    const next = defaultDates()
    setForm({
      startDate: next.startDate,
      endDate: next.endDate,
      guests: 2,
      notes: '',
      roomId: initialRoomId || hotel?.rooms?.[0]?._id || '',
    })
    setDatePicker('')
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
  }, [open, hotel?._id, hotel?.rooms, initialRoomId, onClose])

  const selectedRoom = useMemo(
    () => rooms.find((r) => String(r._id) === String(form.roomId)),
    [rooms, form.roomId]
  )

  const blockedDates = useMemo(
    () => blockedStayKeys(selectedRoom?.blockedDates || []),
    [selectedRoom]
  )

  const stayBlocked = rangeHitsBlocked(
    form.startDate,
    form.endDate,
    blockedDates
  )

  const nightPrice = Number(
    selectedRoom?.effectivePrice ??
      selectedRoom?.pricePerNight ??
      hotel?.effectivePrice ??
      hotel?.pricePerNight ??
      0
  )
  const nights = nightsBetween(form.startDate, form.endDate)
  const estimate = nights > 0 ? nightPrice * nights : nightPrice
  const showOffer =
    selectedRoom?.hasActiveOffer &&
    Number(selectedRoom?.originalPrice || selectedRoom?.listPricePerNight || 0) >
      nightPrice

  if (!open || !hotel) return null

  const canBook = isAuthenticated && user?.role === 'tourist'

  const adjustGuests = (delta) => {
    setForm((p) => {
      const next = Math.min(20, Math.max(1, Number(p.guests) + delta))
      return { ...p, guests: next }
    })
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
    if (rooms.length > 0 && !form.roomId) {
      toast.error('Select a room')
      return
    }
    if (nights <= 0) {
      toast.error('Check-out must be after check-in')
      return
    }
    if (stayBlocked || blockedDates.has(toStayDayKey(form.startDate))) {
      toast.error('This room is blocked on the selected dates')
      return
    }

    setLoading(true)
    try {
      const { ok, data, status } = await apiFetch('/api/bookings', {
        method: 'POST',
        token,
        body: {
          type: 'hotel',
          hotelId: hotel._id,
          roomId: form.roomId || rooms[0]?._id,
          checkIn: form.startDate,
          checkOut: form.endDate,
          guests: Number(form.guests) || 1,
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
      aria-labelledby="booking-modal-title"
    >
      <button
        type="button"
        aria-label="Close booking dialog"
        className="absolute inset-0 bg-[#0f1a28]/50"
        onClick={onClose}
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-xl border border-line bg-bg shadow-[0_20px_56px_-28px_rgba(15,26,40,0.55)] sm:rounded-xl">
        {/* Header */}
        <div className="shrink-0 border-b border-line bg-panel px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            {hotel.image ? (
              <img
                src={hotel.image}
                alt=""
                className="h-10 w-10 shrink-0 rounded-lg object-cover"
              />
            ) : (
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <BedDouble className="h-4 w-4" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-brand">
                Request a stay
              </p>
              <h2
                id="booking-modal-title"
                className="truncate text-[14px] font-bold tracking-tight text-ink"
              >
                {hotel.name}
              </h2>
              <p className="truncate text-[11px] text-muted">
                {hotel.location || hotel.destination}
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

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3">
          {!isAuthenticated ? (
            <div className="rounded-xl border border-line bg-panel p-3.5">
              <p className="text-[13px] font-semibold text-ink">Sign in to book</p>
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                Log in as a tourist to send a booking request for this stay.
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
              <p className="mt-1 text-[12px] leading-relaxed text-muted">
                Booking requests are available on tourist accounts.
              </p>
              <Button to="/" variant="outline" className="mt-3 h-9 w-full text-[13px]">
                Back to site
              </Button>
            </div>
          ) : (
            <form
              id="hotel-booking-form"
              onSubmit={handleSubmit}
              className="space-y-3"
            >
              {rooms.length > 0 ? (
                <section>
                  <div className="mb-1.5 flex items-end justify-between gap-2">
                    <h3 className="text-[11px] font-bold uppercase tracking-[0.08em] text-ink">
                      Choose a room
                    </h3>
                    <p className="text-[10px] text-muted">
                      {rooms.length} option{rooms.length === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {rooms.map((room) => {
                      const selected = String(form.roomId) === String(room._id)
                      return (
                        <button
                          key={room._id}
                          type="button"
                          onClick={() =>
                            setForm((p) => ({ ...p, roomId: room._id }))
                          }
                          className={`relative flex min-h-[4.75rem] flex-col rounded-xl border bg-panel p-2.5 text-left transition ${
                            selected
                              ? 'border-brand ring-1 ring-brand/25'
                              : 'border-line hover:border-brand/40'
                          }`}
                        >
                          <span
                            className={`absolute right-2 top-2 inline-flex h-4 w-4 items-center justify-center rounded-full border ${
                              selected
                                ? 'border-brand bg-brand text-white'
                                : 'border-line bg-panel text-transparent'
                            }`}
                          >
                            <Check className="h-2.5 w-2.5" strokeWidth={3} />
                          </span>
                          {room.hasActiveOffer ? (
                            <OfferFlag
                              discountPercentage={room.discountPercentage}
                              className="mb-1 self-start"
                            />
                          ) : null}
                          <p className="pr-5 text-[13px] font-semibold text-ink">
                            {roomTypeLabel(room)}
                          </p>
                          {room.capacity != null ? (
                            <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-muted">
                              <Users className="h-2.5 w-2.5 shrink-0" />
                              Up to {room.capacity}
                            </p>
                          ) : null}
                          <div className="mt-auto pt-1.5">
                            <p className="text-[12px] font-bold text-ink">
                              NPR{' '}
                              {Number(
                                room.effectivePrice || room.pricePerNight || 0
                              ).toLocaleString()}
                              <span className="text-[10px] font-medium text-muted">
                                {' '}
                                / night
                              </span>
                            </p>
                            {room.hasActiveOffer ? (
                              <p className="gd-offer-price-was text-[10px]">
                                NPR{' '}
                                {Number(
                                  room.originalPrice ||
                                    room.listPricePerNight ||
                                    0
                                ).toLocaleString()}
                              </p>
                            ) : null}
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </section>
              ) : null}

              <section className="rounded-xl border border-line bg-panel p-2.5">
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em] text-ink">
                  Dates & guests
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted">
                      <CalendarDays className="h-3 w-3 text-brand" />
                      Check-in
                    </span>
                    <button
                      type="button"
                      className={`${fieldClass} text-left`}
                      onClick={() =>
                        setDatePicker((cur) => (cur === 'in' ? '' : 'in'))
                      }
                    >
                      {form.startDate || 'Select check-in'}
                    </button>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted">
                      <CalendarDays className="h-3 w-3 text-brand" />
                      Check-out
                    </span>
                    <button
                      type="button"
                      className={`${fieldClass} text-left`}
                      onClick={() =>
                        setDatePicker((cur) => (cur === 'out' ? '' : 'out'))
                      }
                    >
                      {form.endDate || 'Select check-out'}
                    </button>
                  </label>
                </div>
                {datePicker === 'in' ? (
                  <StayDateCalendar
                    value={form.startDate}
                    minDate={new Date()}
                    blockedDates={blockedDates}
                    disableBlocked
                    onChange={(next) => {
                      setForm((p) => {
                        const endDate =
                          p.endDate && p.endDate > next
                            ? p.endDate
                            : (() => {
                                const d = new Date(`${next}T00:00:00`)
                                d.setDate(d.getDate() + 1)
                                return toStayDayKey(d)
                              })()
                        return { ...p, startDate: next, endDate }
                      })
                      setDatePicker('out')
                    }}
                  />
                ) : null}
                {datePicker === 'out' ? (
                  <StayDateCalendar
                    value={form.endDate}
                    minDate={
                      form.startDate
                        ? (() => {
                            const d = new Date(`${form.startDate}T00:00:00`)
                            d.setDate(d.getDate() + 1)
                            return d
                          })()
                        : new Date()
                    }
                    blockedDates={blockedDates}
                    disableBlocked={false}
                    isDateDisabled={(key) =>
                      rangeHitsBlocked(form.startDate, key, blockedDates)
                    }
                    onChange={(next) => {
                      setForm((p) => ({ ...p, endDate: next }))
                      setDatePicker('')
                    }}
                  />
                ) : null}
                {stayBlocked ? (
                  <p className="gd-staycal-warn">
                    This room is blocked on the selected dates
                  </p>
                ) : null}

                <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-line bg-subtle px-2.5 py-1.5">
                  <div>
                    <p className="inline-flex items-center gap-1 text-[12px] font-semibold text-ink">
                      <Users className="h-3 w-3 text-brand" />
                      Guests
                    </p>
                    <p className="text-[10px] text-muted">1–20</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Fewer guests"
                      onClick={() => adjustGuests(-1)}
                      className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-line bg-panel text-ink transition hover:border-brand hover:text-brand"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="min-w-[2ch] text-center text-[13px] font-bold text-ink">
                      {form.guests}
                    </span>
                    <button
                      type="button"
                      aria-label="More guests"
                      onClick={() => adjustGuests(1)}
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
                    placeholder="Arrival time, special requests…"
                    className="min-h-[52px] w-full resize-none rounded-lg border border-line bg-panel px-2.5 py-2 text-[12px] text-ink outline-none transition placeholder:text-muted focus:border-brand"
                  />
                </label>
              </section>
            </form>
          )}
        </div>

        {/* Footer */}
        {canBook ? (
          <div className="shrink-0 border-t border-line bg-panel px-3.5 py-2.5">
            <div className="mb-2 flex items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
                  {nights > 0 ? `${nights} night${nights === 1 ? '' : 's'}` : 'Estimate'}
                </p>
                <p className="text-[14px] font-bold tracking-tight text-ink">
                  NPR {estimate.toLocaleString()}
                </p>
                {showOffer ? (
                  <p className="gd-offer-save">
                    You save{' '}
                    {`NPR ${(
                      (Number(
                        selectedRoom.originalPrice ||
                          selectedRoom.listPricePerNight ||
                          0
                      ) -
                        nightPrice) *
                      Math.max(1, nights)
                    ).toLocaleString()}`}
                  </p>
                ) : null}
              </div>
              {selectedRoom ? (
                <p className="max-w-[50%] truncate text-right text-[11px] text-muted">
                  {roomTypeLabel(selectedRoom)}
                </p>
              ) : null}
            </div>
            <PaymentWindowNotice />
            <Button
              type="submit"
              form="hotel-booking-form"
              className="h-9 w-full text-[13px]"
              disabled={
                loading ||
                (rooms.length > 0 && !form.roomId) ||
                stayBlocked
              }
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
