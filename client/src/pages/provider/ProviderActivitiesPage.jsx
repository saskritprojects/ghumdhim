import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import { StatusBadge } from '../../components/dashboard/DashPrimitives'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { OpsImageField } from '../../components/ui/OpsImageField'
import GenerateListingCopyButton from '../../components/ui/GenerateListingCopyButton'

const emptyForm = {
  name: '',
  price: '',
  duration: '',
  location: '',
  destination: '',
  description: '',
  image: '',
  latitude: '',
  longitude: '',
}

function activityToForm(a) {
  return {
    name: a.name || '',
    price: a.price ?? '',
    duration: a.duration || '',
    location: a.location || '',
    destination: a.destination || a.location || '',
    description: a.description || '',
    image: a.image || '',
    latitude: a.latitude ?? '',
    longitude: a.longitude ?? '',
  }
}

function activityId(a) {
  return a?._id || a?.id
}

export default function ProviderActivitiesPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [query, setQuery] = useState('')
  const [capForm, setCapForm] = useState({ date: '', capacity: '10' })
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/provider/activities', { token })
    setItems(
      ok
        ? data?.items || data?.activities || (Array.isArray(data) ? data : [])
        : []
    )
    setLoading(false)
  }, [token])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter((a) => {
      const hay = [
        a.name,
        a.location,
        a.destination,
        a.duration,
        a.listingStatus,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [items, query])

  const editingActivity = useMemo(
    () => items.find((a) => String(activityId(a)) === String(editingId)),
    [items, editingId]
  )

  const setField = (key) => (e) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }))

  const resetEditor = () => {
    setEditingId(null)
    setForm(emptyForm)
    setCapForm({ date: '', capacity: '10' })
  }

  const startEdit = (activity) => {
    setEditingId(activityId(activity))
    setForm(activityToForm(activity))
    setCapForm({ date: '', capacity: '10' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const buildBody = () => {
    const body = {
      name: form.name.trim(),
      price: Number(form.price) || 0,
      duration: form.duration.trim(),
      location: (form.location || form.destination).trim(),
      destination: (form.destination || form.location).trim(),
      description: form.description,
      image: form.image,
    }
    if (form.latitude !== '') body.latitude = Number(form.latitude)
    if (form.longitude !== '') body.longitude = Number(form.longitude)
    return body
  }

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    const body = buildBody()
    const { ok, data } = editingId
      ? await apiFetch(`/api/provider/activities/${editingId}`, {
          method: 'PUT',
          token,
          body,
        })
      : await apiFetch('/api/provider/activities', {
          method: 'POST',
          token,
          body,
        })
    setSaving(false)
    if (!ok) {
      toast.error(data?.message || 'Could not save activity')
      return
    }
    toast.success(editingId ? 'Activity updated' : 'Activity created')
    resetEditor()
    load()
  }

  const addCapacity = async (e) => {
    e.preventDefault()
    if (!editingId) {
      toast.error('Save or select an activity first')
      return
    }
    if (!capForm.date) {
      toast.error('Pick a date')
      return
    }
    const activity = editingActivity
    if (!activity) return
    const next = [...(activity.capacityPerDate || [])]
    const day = new Date(capForm.date)
    day.setHours(0, 0, 0, 0)
    const existing = next.findIndex(
      (c) => new Date(c.date).toDateString() === day.toDateString()
    )
    const entry = {
      date: day.toISOString(),
      capacity: Number(capForm.capacity) || 0,
    }
    if (existing >= 0) next[existing] = entry
    else next.push(entry)

    const { ok, data } = await apiFetch(`/api/provider/activities/${editingId}`, {
      method: 'PUT',
      token,
      body: { capacityPerDate: next },
    })
    if (!ok) {
      toast.error(data?.message || 'Could not update capacity')
      return
    }
    toast.success('Capacity saved')
    setCapForm({ date: '', capacity: '10' })
    load()
  }

  const removeCapacity = async (dateValue) => {
    if (!editingId || !editingActivity) return
    const next = (editingActivity.capacityPerDate || []).filter(
      (c) => new Date(c.date).toDateString() !== new Date(dateValue).toDateString()
    )
    const { ok, data } = await apiFetch(`/api/provider/activities/${editingId}`, {
      method: 'PUT',
      token,
      body: { capacityPerDate: next },
    })
    if (!ok) {
      toast.error(data?.message || 'Could not remove capacity')
      return
    }
    toast.success('Capacity date removed')
    load()
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const id = activityId(deleteTarget)
    const { ok, data } = await apiFetch(`/api/provider/activities/${id}`, {
      method: 'DELETE',
      token,
    })
    setDeleting(false)
    if (!ok) {
      toast.error(data?.message || 'Could not delete')
      return
    }
    toast.success('Activity deleted')
    if (String(editingId) === String(id)) resetEditor()
    setDeleteTarget(null)
    load()
  }

  return (
    <div className="gd-prov-inv">
      <header className="gd-prov-inv-head">
        <div>
          <span>Inventory</span>
          <h1>Activities</h1>
          <p>Create listings, edit details, and set daily capacity</p>
        </div>
        <div className="gd-prov-inv-head-meta">
          <strong>{items.length}</strong>
          <em>listing{items.length === 1 ? '' : 's'}</em>
        </div>
      </header>

      <div className="gd-prov-inv-board">
        <section className="gd-prov-inv-editor">
          <div className="gd-prov-inv-panel-head">
            <h2>{editingId ? 'Edit activity' : 'Add activity'}</h2>
            {editingId ? (
              <button type="button" className="gd-ops-btn is-ghost" onClick={resetEditor}>
                New
              </button>
            ) : null}
          </div>

          <form onSubmit={save} className="gd-prov-inv-form">
            <label>
              <span>Name</span>
              <input
                required
                value={form.name}
                onChange={setField('name')}
                placeholder="e.g. Sunrise paragliding"
              />
            </label>

            <div className="gd-prov-inv-grid3">
              <label>
                <span>Price (NPR)</span>
                <input
                  required
                  type="number"
                  min="0"
                  value={form.price}
                  onChange={setField('price')}
                />
              </label>
              <label>
                <span>Duration</span>
                <input
                  value={form.duration}
                  onChange={setField('duration')}
                  placeholder="4 hours"
                />
              </label>
              <label>
                <span>Location</span>
                <input
                  value={form.location}
                  onChange={setField('location')}
                  placeholder="Pokhara"
                />
              </label>
            </div>

            <label>
              <span>Destination</span>
              <input
                value={form.destination}
                onChange={setField('destination')}
                placeholder="Same as location if blank"
              />
            </label>

            <OpsImageField
              label="Activity photo"
              token={token}
              value={form.image}
              onChange={(next) => setForm((p) => ({ ...p, image: next }))}
            />

            <div className="gd-prov-inv-grid2">
              <label>
                <span>Latitude</span>
                <input
                  type="number"
                  step="any"
                  value={form.latitude}
                  onChange={setField('latitude')}
                />
              </label>
              <label>
                <span>Longitude</span>
                <input
                  type="number"
                  step="any"
                  value={form.longitude}
                  onChange={setField('longitude')}
                />
              </label>
            </div>

            <label>
              <span>Description</span>
              <div className="gd-ai-gen-row">
                <GenerateListingCopyButton
                  entityType="activity"
                  fields={['description']}
                  getDraft={() => ({
                    name: form.name,
                    destination: form.destination,
                    location: form.location,
                    duration: form.duration,
                    price: form.price,
                    description: form.description,
                  })}
                  onApply={(copy) =>
                    setForm((prev) => ({
                      ...prev,
                      description: copy.description ?? prev.description,
                    }))
                  }
                />
              </div>
              <textarea
                rows={3}
                value={form.description}
                onChange={setField('description')}
                placeholder="What travellers can expect"
              />
            </label>

            <div className="gd-prov-inv-form-actions">
              <button type="submit" className="gd-ops-btn" disabled={saving}>
                {saving
                  ? 'Saving…'
                  : editingId
                    ? 'Save changes'
                    : 'Create activity'}
              </button>
              {editingId ? (
                <button
                  type="button"
                  className="gd-ops-btn is-ghost"
                  onClick={resetEditor}
                >
                  Cancel
                </button>
              ) : null}
            </div>
          </form>

          {editingId ? (
            <div className="gd-prov-inv-capacity">
              <h3>Daily capacity</h3>
              <p>
                Override how many people can book this activity on a specific
                date.
              </p>
              <form onSubmit={addCapacity} className="gd-prov-inv-cap-form">
                <input
                  required
                  type="date"
                  value={capForm.date}
                  onChange={(e) =>
                    setCapForm((p) => ({ ...p, date: e.target.value }))
                  }
                />
                <input
                  required
                  type="number"
                  min="0"
                  value={capForm.capacity}
                  onChange={(e) =>
                    setCapForm((p) => ({ ...p, capacity: e.target.value }))
                  }
                  placeholder="Capacity"
                />
                <button type="submit" className="gd-ops-btn is-ghost">
                  <Plus className="h-4 w-4" />
                  Set
                </button>
              </form>
              {(editingActivity?.capacityPerDate || []).length > 0 ? (
                <div className="gd-prov-inv-chips">
                  {(editingActivity.capacityPerDate || []).map((c) => {
                    const key = String(c.date)
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => removeCapacity(c.date)}
                        title="Remove date"
                      >
                        {new Date(c.date).toLocaleDateString()} · {c.capacity} ×
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className="gd-ops-empty" style={{ marginTop: 10 }}>
                  Using default max participants until you set dates.
                </p>
              )}
            </div>
          ) : null}
        </section>

        <section className="gd-prov-inv-list">
          <div className="gd-prov-inv-panel-head">
            <h2>Listings</h2>
            <label className="gd-prov-inv-search">
              <Search className="h-4 w-4" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search activities…"
              />
            </label>
          </div>

          {loading ? (
            <p className="gd-ops-empty">Loading activities…</p>
          ) : filtered.length === 0 ? (
            <p className="gd-ops-empty">
              {items.length === 0
                ? 'No activities yet. Create your first listing.'
                : 'No activities match your search.'}
            </p>
          ) : (
            <ul className="gd-prov-inv-cards">
              {filtered.map((a) => {
                const id = activityId(a)
                const active = String(editingId) === String(id)
                return (
                  <li
                    key={id}
                    className={`gd-prov-inv-card${active ? ' is-active' : ''}`}
                  >
                    <div className="gd-prov-inv-card-media">
                      {a.image ? (
                        <img src={a.image} alt="" />
                      ) : (
                        <span>No photo</span>
                      )}
                    </div>
                    <div className="gd-prov-inv-card-body">
                      <div className="gd-prov-inv-card-top">
                        <h3>{a.name}</h3>
                        <StatusBadge status={a.listingStatus || 'approved'} />
                      </div>
                      <p>
                        NPR {Number(a.price || 0).toLocaleString()} ·{' '}
                        {a.duration || '—'} · {a.location || a.destination || '—'}
                      </p>
                      {(a.capacityPerDate || []).length > 0 ? (
                        <p className="gd-prov-inv-card-note">
                          {(a.capacityPerDate || []).length} capacity date
                          {(a.capacityPerDate || []).length === 1 ? '' : 's'} set
                        </p>
                      ) : (
                        <p className="gd-prov-inv-card-note">
                          Default capacity
                        </p>
                      )}
                      <div className="gd-prov-inv-card-acts">
                        <button type="button" onClick={() => startEdit(a)}>
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          className="is-danger"
                          onClick={() => setDeleteTarget(a)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete activity?"
        message={
          deleteTarget
            ? `“${deleteTarget.name}” will be removed from your listings. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
