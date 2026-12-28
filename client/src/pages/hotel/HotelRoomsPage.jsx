import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import { resolveMediaUrl } from '../../utils/mediaUrl'
import Select from '../../components/ui/Select'
import { OpsImageListField } from '../../components/ui/OpsImageField'

const ROOM_TYPES = [
  'Standard',
  'Single',
  'Double',
  'Twin',
  'Deluxe',
  'Suite',
  'Family',
  'Dorm',
]

const emptyForm = {
  name: '',
  type: '',
  capacity: '',
  pricePerNight: '',
  quantity: '',
  images: '',
  blockedDates: [],
  blockDateInput: '',
}

function keepNonNegative(value) {
  if (value === '') return ''
  if (String(value).includes('-')) return ''
  const n = Number(value)
  if (Number.isNaN(n) || n < 0) return ''
  return value
}

function blockMinusKey(event) {
  if (['-', '+', 'e', 'E'].includes(event.key)) event.preventDefault()
}

function roomToForm(room) {
  return {
    name: room.name || '',
    type: room.type || '',
    capacity: room.capacity ?? '',
    pricePerNight: room.pricePerNight ?? '',
    quantity: room.totalCount ?? room.quantity ?? '',
    images: Array.isArray(room.images) ? room.images.join(', ') : '',
    blockedDates: (room.blockedDates || []).map((d) =>
      String(d).slice(0, 10)
    ),
    blockDateInput: '',
  }
}

function kycReady(user) {
  return (
    user?.verificationStatus === 'verified' &&
    Boolean(user?.kycCitizenshipPhoto) &&
    Boolean(user?.kycBusinessPhoto)
  )
}

export default function HotelRoomsPage() {
  const { token, user } = useAuth()
  const canManageRooms = kycReady(user)
  const toast = useToast()
  const [rooms, setRooms] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState(null)
  const [formMode, setFormMode] = useState('add')
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [typeFilter, setTypeFilter] = useState('all')

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/hotel/rooms', { token })
    setRooms(
      ok
        ? data?.items || data?.rooms || (Array.isArray(data) ? data : [])
        : []
    )
    setLoading(false)
  }, [token])

  useEffect(() => {
    load()
  }, [load])

  const closeForm = useCallback(() => {
    setFormOpen(false)
    setEditingId(null)
    setFormMode('add')
    setForm(emptyForm)
  }, [])

  useEffect(() => {
    if (!formOpen) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') closeForm()
    }
    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [formOpen, closeForm])

  const filtered = useMemo(() => {
    if (typeFilter === 'all') return rooms
    return rooms.filter(
      (r) => String(r.type || '').toLowerCase() === typeFilter.toLowerCase()
    )
  }, [rooms, typeFilter])

  const parseImages = () =>
    String(form.images || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

  const imageList = useMemo(
    () =>
      String(form.images || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [form.images]
  )

  const openAdd = () => {
    if (!canManageRooms) {
      toast.error('Complete KYC Verify and wait for admin approval before adding rooms.')
      return
    }
    setEditingId(null)
    setFormMode('add')
    setForm(emptyForm)
    setFormOpen(true)
  }

  const save = async (e) => {
    e.preventDefault()
    if (formMode === 'view') return
    if (!canManageRooms) {
      toast.error('Complete KYC Verify and wait for admin approval before adding rooms.')
      return
    }
    const capacity = Number(form.capacity)
    const pricePerNight = Number(form.pricePerNight)
    const quantity = Number(form.quantity)
    if (!form.type) {
      toast.error('Choose a room type')
      return
    }
    if (!(capacity > 0) || !(quantity > 0) || pricePerNight < 0 || form.pricePerNight === '') {
      toast.error('Capacity, price and quantity must be zero or more, and capacity and quantity must be at least 1.')
      return
    }
    const payload = {
      name: form.name,
      type: form.type,
      capacity,
      pricePerNight,
      totalCount: quantity,
      images: parseImages(),
      blockedDates: form.blockedDates,
    }

    let ok
    let data
    if (editingId) {
      ;({ ok, data } = await apiFetch(`/api/hotel/rooms/${editingId}`, {
        method: 'PUT',
        token,
        body: payload,
      }))
      if (!ok) {
        const nextRooms = rooms.map((r) => {
          const id = r.id || r._id
          if (String(id) !== String(editingId)) return r
          return { ...r, ...payload }
        })
        ;({ ok, data } = await apiFetch('/api/hotel/rooms', {
          method: 'PUT',
          token,
          body: { rooms: nextRooms },
        }))
      }
    } else {
      ;({ ok, data } = await apiFetch('/api/hotel/rooms', {
        method: 'POST',
        token,
        body: payload,
      }))
    }

    if (!ok) {
      toast.error(data?.message || 'Could not save room')
      return
    }
    toast.success(editingId ? 'Room updated' : 'Room saved')
    closeForm()
    load()
  }

  const startView = (room) => {
    setEditingId(room.id || room._id)
    setFormMode('view')
    setForm(roomToForm(room))
    setFormOpen(true)
  }

  const startEdit = (room) => {
    if (!canManageRooms) {
      toast.error('Complete KYC Verify and wait for admin approval before adding rooms.')
      return
    }
    setEditingId(room.id || room._id)
    setFormMode('edit')
    setForm(roomToForm(room))
    setFormOpen(true)
  }

  const addBlockedDate = () => {
    const d = form.blockDateInput
    if (!d) return
    if (form.blockedDates.includes(d)) return
    setForm((p) => ({
      ...p,
      blockedDates: [...p.blockedDates, d].sort(),
      blockDateInput: '',
    }))
  }

  const removeBlockedDate = (d) => {
    setForm((p) => ({
      ...p,
      blockedDates: p.blockedDates.filter((x) => x !== d),
    }))
  }

  const remove = async (id) => {
    if (!canManageRooms) {
      toast.error('Complete KYC Verify and wait for admin approval before adding rooms.')
      return
    }
    const { ok, data } = await apiFetch(`/api/hotel/rooms/${id}`, {
      method: 'DELETE',
      token,
    })
    if (!ok) {
      toast.error(data?.message || 'Could not delete')
      return
    }
    toast.success('Room removed')
    if (String(editingId) === String(id)) closeForm()
    load()
  }

  return (
    <div className="gd-hrooms">
      <header className="gd-guide-bookings-mast">
        <div>
          <span className="gd-guide-bookings-kicker">Property stock</span>
          <h1>Room inventory</h1>
          <p>Filter by type and manage room stock</p>
        </div>
        <div className="gd-guide-bookings-mast-actions">
          <span className="gd-hrooms-count">
            {rooms.length}{' '}
            {rooms.length === 1 ? 'room type' : 'room types'}
          </span>
          <button
            type="button"
            className="gd-hrooms-btn"
            onClick={openAdd}
            disabled={!canManageRooms}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add room
          </button>
        </div>
      </header>

      {!canManageRooms ? (
        <p className="gd-hrooms-kyc">
          Complete KYC Verify and wait for admin approval before adding rooms.{' '}
          <Link to="/hotel/kyc">Open KYC Verify</Link>
        </p>
      ) : null}

      <div className="gd-hrooms-board">
        <aside className="gd-hrooms-rail" aria-label="Filter by type">
          <button
            type="button"
            className={typeFilter === 'all' ? 'is-on' : ''}
            onClick={() => setTypeFilter('all')}
          >
            All types
          </button>
          {ROOM_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              className={typeFilter === t ? 'is-on' : ''}
              onClick={() => setTypeFilter(t)}
            >
              {t}
            </button>
          ))}
        </aside>

        <section className="gd-hrooms-list">
          <h2>Stock board</h2>
          {loading ? (
            <p className="gd-hrooms-empty">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="gd-hrooms-empty">No rooms in this filter.</p>
          ) : (
            filtered.map((r) => (
              <div key={r.id || r._id} className="gd-hrooms-row">
                <div>
                  <h3>{r.name}</h3>
                  <p>
                    {r.type || 'Room'} · NPR{' '}
                    {Number(r.pricePerNight || 0).toLocaleString()} ·{' '}
                    {r.capacity} guests · qty{' '}
                    {r.totalCount ?? r.quantity ?? 1}
                    {r.images?.length
                      ? ` · ${r.images.length} images`
                      : ''}
                    {r.blockedDates?.length
                      ? ` · ${r.blockedDates.length} blocked`
                      : ''}
                  </p>
                </div>
                <div className="gd-hrooms-acts">
                  <button type="button" onClick={() => startView(r)}>
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(r)}
                    disabled={!canManageRooms}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(r.id || r._id)}
                    disabled={!canManageRooms}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </section>
      </div>

      {formOpen ? (
        <div
          className="gd-hrooms-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gd-hrooms-dialog-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeForm()
          }}
        >
          <div className="gd-hrooms-dialog">
            <div className="gd-hrooms-dialog-head">
              <h2 id="gd-hrooms-dialog-title">
                {formMode === 'view'
                  ? 'View room'
                  : editingId
                    ? 'Edit room'
                    : 'Add room'}
              </h2>
              <button
                type="button"
                className="gd-hrooms-dialog-close"
                onClick={closeForm}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {formMode === 'view' ? (
              <div className="gd-hrooms-view">
                <div className="gd-hrooms-view-grid">
                  <div className="gd-hrooms-view-item is-full">
                    <span>Room name</span>
                    <strong>{form.name || '—'}</strong>
                  </div>
                  <div className="gd-hrooms-view-item is-full">
                    <span>Room type</span>
                    <strong>{form.type || '—'}</strong>
                  </div>
                  <div className="gd-hrooms-view-item">
                    <span>Capacity</span>
                    <strong>{form.capacity || '—'}</strong>
                  </div>
                  <div className="gd-hrooms-view-item">
                    <span>Price</span>
                    <strong>
                      {form.pricePerNight === ''
                        ? '—'
                        : `NPR ${Number(form.pricePerNight).toLocaleString()}`}
                    </strong>
                  </div>
                  <div className="gd-hrooms-view-item">
                    <span>Qty</span>
                    <strong>{form.quantity || '—'}</strong>
                  </div>
                </div>
                <div className="gd-hrooms-view-block">
                  <span>Images</span>
                  {imageList.length ? (
                    <div className="gd-hrooms-view-photos">
                      {imageList.map((url) => (
                        <img key={url} src={resolveMediaUrl(url)} alt="" />
                      ))}
                    </div>
                  ) : (
                    <p>No images</p>
                  )}
                </div>
                <div className="gd-hrooms-view-block">
                  <span>Blocked dates</span>
                  {form.blockedDates.length ? (
                    <div className="gd-hrooms-chips">
                      {form.blockedDates.map((d) => (
                        <em key={d}>{d}</em>
                      ))}
                    </div>
                  ) : (
                    <p>No blocked dates</p>
                  )}
                </div>
                <div className="gd-hrooms-form-actions">
                  <button
                    type="button"
                    className="gd-hrooms-btn"
                    onClick={closeForm}
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
            <form className="gd-hrooms-form" onSubmit={save}>
              <fieldset
                disabled={!canManageRooms}
                className="gd-hrooms-fieldset"
              >
                <input
                  required
                  placeholder="Room name"
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                />
                <Select
                  value={form.type}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, type: e.target.value }))
                  }
                  options={ROOM_TYPES.map((t) => ({ value: t, label: t }))}
                  placeholder="Choose room type"
                  aria-label="Room type"
                />
                <div className="gd-hrooms-grid3">
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="Capacity"
                    value={form.capacity}
                    onKeyDown={blockMinusKey}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        capacity: keepNonNegative(e.target.value),
                      }))
                    }
                  />
                  <input
                    type="number"
                    min="0"
                    required
                    placeholder="Price"
                    value={form.pricePerNight}
                    onKeyDown={blockMinusKey}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        pricePerNight: keepNonNegative(e.target.value),
                      }))
                    }
                  />
                  <input
                    type="number"
                    min="1"
                    required
                    placeholder="Qty"
                    value={form.quantity}
                    onKeyDown={blockMinusKey}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        quantity: keepNonNegative(e.target.value),
                      }))
                    }
                  />
                </div>
                <OpsImageListField
                  token={token}
                  values={imageList}
                  onChange={(next) =>
                    setForm((p) => ({ ...p, images: next.join(', ') }))
                  }
                />
                <div className="gd-hrooms-block-row">
                  <input
                    type="date"
                    value={form.blockDateInput}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, blockDateInput: e.target.value }))
                    }
                  />
                  <button
                    type="button"
                    className="gd-hrooms-btn is-ghost"
                    onClick={addBlockedDate}
                  >
                    Block
                  </button>
                </div>
                {form.blockedDates.length > 0 ? (
                  <div className="gd-hrooms-chips">
                    {form.blockedDates.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => removeBlockedDate(d)}
                      >
                        {d} ×
                      </button>
                    ))}
                  </div>
                ) : null}
                <div className="gd-hrooms-form-actions">
                  <button type="submit" className="gd-hrooms-btn">
                    {editingId ? 'Save room' : 'Add room'}
                  </button>
                  <button
                    type="button"
                    className="gd-hrooms-btn is-ghost"
                    onClick={closeForm}
                  >
                    Cancel
                  </button>
                </div>
              </fieldset>
            </form>
            )}
          </div>
        </div>
      ) : null}
    </div>
  )
}
