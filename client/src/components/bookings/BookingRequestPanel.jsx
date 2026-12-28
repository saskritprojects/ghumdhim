import { PaymentWindowNotice } from './PaymentDeadline'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../ui/Button'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'

function defaultDates() {
  const start = new Date()
  start.setDate(start.getDate() + 7)
  const end = new Date(start)
  end.setDate(end.getDate() + 2)
  const fmt = (d) => d.toISOString().slice(0, 10)
  return { startDate: fmt(start), endDate: fmt(end) }
}

/**
 * Compact "Request booking" panel for hotel/guide/activity detail pages.
 */
export default function BookingRequestPanel({
  type,
  targetId,
  roomId,
  rooms = [],
  title = 'Request booking',
  priceLabel,
}) {
  const { token, isAuthenticated, user } = useAuth()
  const toast = useToast()
  const defaults = defaultDates()
  const [form, setForm] = useState({
    startDate: defaults.startDate,
    endDate: defaults.endDate,
    guests: 2,
    notes: '',
    roomId: roomId || rooms[0]?._id || '',
  })
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(false)

  if (!isAuthenticated) {
    return (
      <div className="rounded-gd-xl border border-line bg-panel p-gd-5 shadow-gd-card">
        <h3 className="gd-h4 text-ink">{title}</h3>
        <p className="gd-body-sm mt-2 text-muted">
          Log in as a tourist to request a booking.
        </p>
        <Button to="/login" className="mt-gd-4 h-11 w-full">
          Log in to book
        </Button>
      </div>
    )
  }

  if (user?.role !== 'tourist') {
    return (
      <div className="rounded-gd-xl border border-line bg-panel p-gd-5 shadow-gd-card">
        <h3 className="gd-h4 text-ink">{title}</h3>
        <p className="gd-body-sm mt-2 text-muted">
          Booking requests are available on tourist accounts.
        </p>
        <Button to="/" variant="outline" className="mt-gd-4 h-11 w-full">
          Back to site
        </Button>
      </div>
    )
  }

  const packageMissingId = type === 'package' && !targetId

  const buildBody = () => {
    const notes = form.notes
    const guests = Number(form.guests) || 1
    if (type === 'hotel') {
      return {
        type: 'hotel',
        hotelId: targetId,
        roomId: form.roomId || roomId || rooms[0]?._id,
        checkIn: form.startDate,
        checkOut: form.endDate,
        guests,
        notes,
      }
    }
    if (type === 'guide') {
      return {
        type: 'guide',
        guideId: targetId,
        startDate: form.startDate,
        endDate: form.endDate,
        notes,
      }
    }
    if (type === 'activity') {
      return {
        type: 'activity',
        activityId: targetId,
        date: form.startDate,
        participants: guests,
        notes,
      }
    }
    if (type === 'package') {
      return {
        type: 'package',
        packageId: targetId,
        startDate: form.startDate,
        travellers: guests,
        notes,
      }
    }
    return { type, targetId }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const body = buildBody()
    if (type === 'hotel' && !body.roomId) {
      toast.error('No rooms available to book yet')
      return
    }
    if (type === 'package' && !targetId) {
      toast.error('Package is missing an id — cannot book')
      return
    }

    if (type === 'package') {
      setChecking(true)
      try {
        const qs = form.startDate
          ? `?startDate=${encodeURIComponent(form.startDate)}`
          : ''
        const { ok, data } = await apiFetch(
          `/api/packages/${targetId}/availability${qs}`,
          { token }
        )
        if (!ok || data?.available === false) {
          toast.error(data?.message || 'Package is not available')
          return
        }
      } finally {
        setChecking(false)
      }
    }

    setLoading(true)
    try {
      const { ok, data, status } = await apiFetch('/api/bookings', {
        method: 'POST',
        token,
        body,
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
    } catch (err) {
      toast.error(err.message || 'Booking failed')
    } finally {
      setLoading(false)
    }
  }

  const busy = loading || checking

  return (
    <div className="rounded-gd-xl border border-line bg-panel p-gd-5 shadow-gd-card">
      <h3 className="gd-h4 text-ink">{title}</h3>
      {priceLabel ? (
        <p className="gd-caption mt-1 text-muted">{priceLabel}</p>
      ) : null}
      {packageMissingId ? (
        <p className="gd-body-sm mt-2 text-red-600">
          This package cannot be booked (missing id).
        </p>
      ) : null}
      <form onSubmit={handleSubmit} className="mt-gd-4 space-y-gd-3">
        {type === 'hotel' && rooms.length > 0 ? (
          <label className="flex flex-col gap-1">
            <span className="gd-label text-ink">Room</span>
            <select
              value={form.roomId}
              onChange={(e) =>
                setForm((p) => ({ ...p, roomId: e.target.value }))
              }
              className="h-11 rounded-gd-lg border border-line px-3 outline-none focus:border-brand"
            >
              {rooms.map((room) => (
                <option key={room._id} value={room._id}>
                  {room.name} — NPR {room.pricePerNight}/night
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="flex flex-col gap-1">
          <span className="gd-label text-ink">
            {type === 'activity' ? 'Date' : 'Start date'}
          </span>
          <input
            type="date"
            required
            value={form.startDate}
            onChange={(e) =>
              setForm((p) => ({ ...p, startDate: e.target.value }))
            }
            className="h-11 rounded-gd-lg border border-line px-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
          />
        </label>
        {type !== 'activity' && type !== 'package' ? (
          <label className="flex flex-col gap-1">
            <span className="gd-label text-ink">End date</span>
            <input
              type="date"
              required
              value={form.endDate}
              onChange={(e) =>
                setForm((p) => ({ ...p, endDate: e.target.value }))
              }
              className="h-11 rounded-gd-lg border border-line px-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
            />
          </label>
        ) : null}
        <label className="flex flex-col gap-1">
          <span className="gd-label text-ink">
            {type === 'activity'
              ? 'Participants'
              : type === 'package'
                ? 'Travellers'
                : 'Guests'}
          </span>
          <input
            type="number"
            min="1"
            max="20"
            value={form.guests}
            onChange={(e) =>
              setForm((p) => ({ ...p, guests: e.target.value }))
            }
            className="h-11 rounded-gd-lg border border-line px-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="gd-label text-ink">Notes (optional)</span>
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            className="rounded-gd-lg border border-line px-3 py-2 outline-none focus:border-brand focus:ring-2 focus:ring-brand-soft"
          />
        </label>
        <PaymentWindowNotice />
        <Button
          type="submit"
          className="h-11 w-full"
          disabled={busy || packageMissingId}
        >
          {checking
            ? 'Checking availability…'
            : loading
              ? 'Submitting…'
              : 'Request booking'}
        </Button>
      </form>
      <p className="gd-caption mt-gd-3 text-center text-muted">
        Track requests in{' '}
        <Link to="/tourist/bookings" className="font-semibold text-brand">
          My Bookings
        </Link>
      </p>
    </div>
  )
}
