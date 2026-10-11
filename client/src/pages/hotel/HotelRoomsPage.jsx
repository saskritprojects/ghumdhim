import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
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
  type: 'Double',
  capacity: 2,
  pricePerNight: '',
  quantity: 1,
  images: '',
  blockedDates: [],
  blockDateInput: '',
}

function roomToForm(room) {
  return {
    name: room.name || '',
    type: room.type || 'Double',
    capacity: room.capacity ?? 2,
    pricePerNight: room.pricePerNight ?? '',
    quantity: room.totalCount ?? room.quantity ?? 1,
    images: Array.isArray(room.images) ? room.images.join(', ') : '',
    blockedDates: (room.blockedDates || []).map((d) =>
      String(d).slice(0, 10)
    ),
    blockDateInput: '',
  }
}

export default function HotelRoomsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [rooms, setRooms] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState(null)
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

  const save = async (e) => {
    e.preventDefault()
    const payload = {
      name: form.name,
      type: form.type || 'Double',
      capacity: Number(form.capacity),
      pricePerNight: Number(form.pricePerNight),
      totalCount: Number(form.quantity) || 1,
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
    setForm(emptyForm)
    setEditingId(null)
    load()
  }

  const startEdit = (room) => {
    setEditingId(room.id || room._id)
    setForm(roomToForm(room))
  }

  const cancelEdit = () => {
    setEditingId(null)
    setForm(emptyForm)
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
    const { ok, data } = await apiFetch(`/api/hotel/rooms/${id}`, {
      method: 'DELETE',
      token,
    })
    if (!ok) {
      toast.error(data?.message || 'Could not delete')
      return
    }
    toast.success('Room removed')
    if (String(editingId) === String(id)) cancelEdit()
    load()
  }

  return (
    <div className="gd-htl-rooms">
      <header className="gd-htl-rooms-head">
        <div>
          <h1>Room inventory</h1>
          <p>Type rail, editor and live stock board</p>
        </div>
        <span style={{ fontSize: 13, fontWeight: 800 }}>
          {rooms.length} room type{rooms.length === 1 ? '' : 's'}
        </span>
      </header>

      <div className="gd-htl-rooms-board">
        <aside className="gd-htl-rooms-rail" aria-label="Filter by type">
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

        <div className="gd-htl-rooms-main">
          <section className="gd-htl-rooms-editor">
            <h2>{editingId ? 'Edit room' : 'Add room'}</h2>
            <form onSubmit={save}>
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
                aria-label="Room type"
              />
              <div className="gd-htl-rooms-grid3">
                <input
                  type="number"
                  min="1"
                  placeholder="Capacity"
                  value={form.capacity}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, capacity: e.target.value }))
                  }
                />
                <input
                  type="number"
                  min="0"
                  required
                  placeholder="Price"
                  value={form.pricePerNight}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, pricePerNight: e.target.value }))
                  }
                />
                <input
                  type="number"
                  min="1"
                  placeholder="Qty"
                  value={form.quantity}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, quantity: e.target.value }))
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
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="date"
                  value={form.blockDateInput}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, blockDateInput: e.target.value }))
                  }
                />
                <button
                  type="button"
                  className="gd-ops-btn is-ghost"
                  onClick={addBlockedDate}
                >
                  Block
                </button>
              </div>
              {form.blockedDates.length > 0 ? (
                <div className="gd-htl-rooms-chips">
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
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="gd-ops-btn">
                  {editingId ? 'Save room' : 'Add room'}
                </button>
                {editingId ? (
                  <button
                    type="button"
                    className="gd-ops-btn is-ghost"
                    onClick={cancelEdit}
                  >
                    Cancel
                  </button>
                ) : null}
              </div>
            </form>
          </section>

          <section className="gd-htl-rooms-list">
            <h2>Stock board</h2>
            {loading ? (
              <p className="gd-ops-empty">Loading…</p>
            ) : filtered.length === 0 ? (
              <p className="gd-ops-empty">No rooms in this filter.</p>
            ) : (
              filtered.map((r) => (
                <div key={r.id || r._id} className="gd-htl-room-row">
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
                  <div className="acts">
                    <button type="button" onClick={() => startEdit(r)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(r.id || r._id)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
