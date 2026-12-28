import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import { resolveMediaUrl } from '../../utils/mediaUrl'
import { StatusBadge } from '../../components/dashboard/DashPrimitives'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import { OpsImageField } from '../../components/ui/OpsImageField'
import GenerateListingCopyButton from '../../components/ui/GenerateListingCopyButton'
import PlaceSearchField from '../../components/ui/PlaceSearchField'

function linesToText(value) {
  return Array.isArray(value) ? value.filter(Boolean).slice(0, 3).join('\n') : ''
}

function takeThreeLines(value) {
  return String(value || '')
    .split(/\r?\n/)
    .slice(0, 3)
    .join('\n')
}

const ACTIVITY_CATEGORIES = [
  'Adventure',
  'Outdoor',
  'Culture',
  'Wellness',
  'Water Activities',
  'Wildlife',
  'Food & Drink',
  'Photography',
  'Family Friendly',
]

function inferActivityCategory(name = '', category = '') {
  const current = String(category || '').trim()
  if (ACTIVITY_CATEGORIES.includes(current)) return current
  const hay = String(name || '').toLowerCase()
  if (/heritage|temple|durbar|culture|museum|monastery|newari|walk/.test(hay)) {
    return 'Culture'
  }
  if (/safari|wildlife|jungle|bird/.test(hay)) return 'Wildlife'
  if (/raft|kayak|canoe|boating|water/.test(hay)) return 'Water Activities'
  if (/yoga|spa|wellness|meditation/.test(hay)) return 'Wellness'
  if (/food|cook|cuisine|dinner|taste/.test(hay)) return 'Food & Drink'
  if (/photo/.test(hay)) return 'Photography'
  if (/family|kids|child/.test(hay)) return 'Family Friendly'
  if (/para|bungee|trek|climb|zipline|adventure/.test(hay)) return 'Adventure'
  return 'Outdoor'
}

const emptyForm = {
  name: '',
  price: '',
  duration: '',
  location: '',
  destination: '',
  category: '',
  description: '',
  image: '',
  highlights: '',
  includes: '',
  excludes: '',
  maxParticipants: '',
  timeSlots: '09:00\n14:00',
}

function activityToForm(a) {
  return {
    name: a.name || '',
    price: a.price ?? '',
    duration: a.duration || '',
    location: a.location || '',
    destination: a.destination || a.location || '',
    category: a.category || '',
    description: a.description || '',
    image: a.image || '',
    highlights: linesToText(a.highlights),
    includes: linesToText(a.includes),
    excludes: linesToText(a.excludes),
    maxParticipants: a.maxParticipants ?? '',
    timeSlots: Array.isArray(a.timeSlots)
      ? a.timeSlots.filter(Boolean).join('\n')
      : '',
  }
}

function activityId(a) {
  return a?._id || a?.id
}

function activityLines(value) {
  return Array.isArray(value) ? value.filter(Boolean).slice(0, 3) : []
}

function activityPublicPath(activity) {
  const slug = String(activity?.slug || '').trim()
  const status = String(activity?.listingStatus || 'approved').toLowerCase()
  if (!slug || activity?.verified === false || status !== 'approved') return ''
  return `/activities/${encodeURIComponent(slug)}`
}

export default function ProviderActivitiesPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [formMode, setFormMode] = useState('edit')
  const [viewItem, setViewItem] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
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

  const closeForm = useCallback(() => {
    setFormOpen(false)
    setEditingId(null)
    setFormMode('edit')
    setViewItem(null)
    setForm(emptyForm)
    setCapForm({ date: '', capacity: '10' })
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

  const openAdd = () => {
    setEditingId(null)
    setFormMode('edit')
    setViewItem(null)
    setForm(emptyForm)
    setCapForm({ date: '', capacity: '10' })
    setFormOpen(true)
  }

  const startView = (activity) => {
    setEditingId(activityId(activity))
    setFormMode('view')
    setViewItem(activity)
    setForm(activityToForm(activity))
    setCapForm({ date: '', capacity: '10' })
    setFormOpen(true)
  }

  const startEdit = (activity) => {
    setEditingId(activityId(activity))
    setFormMode('edit')
    setViewItem(null)
    setForm(activityToForm(activity))
    setCapForm({ date: '', capacity: '10' })
    setFormOpen(true)
  }

  const buildBody = () => {
    const body = {
      name: form.name.trim(),
      price: Number(form.price) || 0,
      duration: form.duration.trim(),
      location: (form.location || form.destination).trim(),
      destination: (form.destination || form.location).trim(),
      category: inferActivityCategory(form.name, form.category),
      description: form.description,
      image: form.image,
      highlights: takeThreeLines(form.highlights),
      includes: takeThreeLines(form.includes),
      excludes: takeThreeLines(form.excludes),
      maxParticipants: Number(form.maxParticipants) || 0,
      timeSlots: form.timeSlots,
    }
    return body
  }

  const save = async (e) => {
    e.preventDefault()
    if (!(Number(form.maxParticipants) > 0)) {
      toast.error('Set max participants')
      return
    }
    if (
      !String(form.timeSlots || '')
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter(Boolean).length
    ) {
      toast.error('Add at least one time slot')
      return
    }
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
    closeForm()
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
    if (String(editingId) === String(id)) closeForm()
    setDeleteTarget(null)
    load()
  }

  return (
    <div className="gd-pact">
      <header className="gd-guide-bookings-mast">
        <div>
          <span className="gd-guide-bookings-kicker">Inventory</span>
          <h1>Activities</h1>
          <p>Create listings, edit details, and set daily capacity</p>
        </div>
        <div className="gd-guide-bookings-mast-actions">
          <div className="gd-pact-head-meta">
            <strong>{items.length}</strong>
            <em>listing{items.length === 1 ? '' : 's'}</em>
          </div>
          <button type="button" className="gd-pact-btn" onClick={openAdd}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add activity
          </button>
        </div>
      </header>

      <div className="gd-pact-board">
        <section className="gd-pact-list">
          <div className="gd-pact-panel-head">
            <h2>Listings</h2>
            <label className="gd-pact-search">
              <Search className="h-4 w-4" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search activities…"
              />
            </label>
          </div>

          {loading ? (
            <p className="gd-pact-empty">Loading activities…</p>
          ) : filtered.length === 0 ? (
            <p className="gd-pact-empty">
              {items.length === 0
                ? 'No activities yet. Create your first listing.'
                : 'No activities match your search.'}
            </p>
          ) : (
            <ul className="gd-pact-cards">
              {filtered.map((a) => {
                const id = activityId(a)
                const active = String(editingId) === String(id)
                return (
                  <li
                    key={id}
                    className={`gd-pact-card${active ? ' is-active' : ''}`}
                  >
                    <div className="gd-pact-card-media">
                      {a.image ? (
                        <img src={a.image} alt="" />
                      ) : (
                        <span>No photo</span>
                      )}
                    </div>
                    <div className="gd-pact-card-body">
                      <div className="gd-pact-card-top">
                        <h3>{a.name}</h3>
                        <StatusBadge status={a.listingStatus || 'approved'} />
                      </div>
                      <p>
                        NPR {Number(a.price || 0).toLocaleString()} ·{' '}
                        {a.duration || '—'} · {a.location || a.destination || '—'}
                      </p>
                      {(a.capacityPerDate || []).length > 0 ? (
                        <p className="gd-pact-card-note">
                          {(a.capacityPerDate || []).length} capacity date
                          {(a.capacityPerDate || []).length === 1 ? '' : 's'} set
                        </p>
                      ) : (
                        <p className="gd-pact-card-note">
                          Default capacity
                        </p>
                      )}
                      <div className="gd-pact-card-acts">
                        <button type="button" onClick={() => startView(a)}>
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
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

      {formOpen ? (
        <div
          className="gd-pact-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gd-pact-dialog-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeForm()
          }}
        >
          <div className="gd-pact-dialog">
            <div className="gd-pact-dialog-head">
              <h2 id="gd-pact-dialog-title">
                {formMode === 'view'
                  ? 'View activity'
                  : editingId
                    ? 'Edit activity'
                    : 'Add activity'}
              </h2>
              <button
                type="button"
                className="gd-pact-dialog-close"
                onClick={closeForm}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formMode === 'view' && viewItem ? (
              <div className="gd-pact-view">
                {viewItem.image ? (
                  <img
                    className="gd-pact-view-photo"
                    src={resolveMediaUrl(viewItem.image)}
                    alt=""
                  />
                ) : (
                  <p className="gd-pact-view-empty">No photo</p>
                )}
                <div className="gd-pact-view-grid">
                  <div className="gd-pact-view-item is-full">
                    <span>Name</span>
                    <strong>{viewItem.name || '—'}</strong>
                  </div>
                  <div className="gd-pact-view-item">
                    <span>Status</span>
                    <strong>
                      <StatusBadge status={viewItem.listingStatus || 'approved'} />
                    </strong>
                  </div>
                  <div className="gd-pact-view-item">
                    <span>Category</span>
                    <strong>{viewItem.category || '—'}</strong>
                  </div>
                  <div className="gd-pact-view-item">
                    <span>Price</span>
                    <strong>
                      NPR {Number(viewItem.price || 0).toLocaleString()}
                    </strong>
                  </div>
                  <div className="gd-pact-view-item">
                    <span>Duration</span>
                    <strong>{viewItem.duration || '—'}</strong>
                  </div>
                  <div className="gd-pact-view-item">
                    <span>Location</span>
                    <strong>{viewItem.location || '—'}</strong>
                  </div>
                  <div className="gd-pact-view-item">
                    <span>Destination</span>
                    <strong>{viewItem.destination || '—'}</strong>
                  </div>
                  <div className="gd-pact-view-item">
                    <span>Max participants</span>
                    <strong>
                      {Number(viewItem.maxParticipants) > 0
                        ? viewItem.maxParticipants
                        : '—'}
                    </strong>
                  </div>
                  <div className="gd-pact-view-item">
                    <span>Time slots</span>
                    <strong>
                      {(viewItem.timeSlots || []).filter(Boolean).join(', ') ||
                        'Date only'}
                    </strong>
                  </div>
                </div>
                <div className="gd-pact-view-block">
                  <span>Description</span>
                  <p>{viewItem.description || '—'}</p>
                </div>
                <div className="gd-pact-view-block">
                  <span>What you will do</span>
                  {activityLines(viewItem.highlights).length ? (
                    <ul>
                      {activityLines(viewItem.highlights).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>—</p>
                  )}
                </div>
                <div className="gd-pact-view-block">
                  <span>Included</span>
                  {activityLines(viewItem.includes).length ? (
                    <ul>
                      {activityLines(viewItem.includes).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>—</p>
                  )}
                </div>
                <div className="gd-pact-view-block">
                  <span>Not included</span>
                  {activityLines(viewItem.excludes).length ? (
                    <ul>
                      {activityLines(viewItem.excludes).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>—</p>
                  )}
                </div>
                <div className="gd-pact-view-block">
                  <span>Daily capacity</span>
                  {(viewItem.capacityPerDate || []).length ? (
                    <ul>
                      {(viewItem.capacityPerDate || []).map((c) => (
                        <li key={String(c.date)}>
                          {new Date(c.date).toLocaleDateString()} · {c.capacity}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>Default capacity</p>
                  )}
                </div>
                <div className="gd-pact-form-actions">
                  {activityPublicPath(viewItem) ? (
                    <Link
                      className="gd-pact-btn"
                      to={activityPublicPath(viewItem)}
                    >
                      Open public page
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    className="gd-pact-btn is-ghost"
                    onClick={() => startEdit(viewItem)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="gd-pact-btn is-ghost"
                    onClick={closeForm}
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
            <>
            <form onSubmit={save} className="gd-pact-form">
              <label>
                <span>Name</span>
                <input
                  required
                  value={form.name}
                  onChange={setField('name')}
                  placeholder="e.g. Sunrise paragliding"
                />
              </label>
              <div className="gd-ai-gen-row">
                <GenerateListingCopyButton
                  entityType="activity"
                  fields={[
                    'price',
                    'duration',
                    'location',
                    'destination',
                    'category',
                    'description',
                    'highlights',
                    'includes',
                    'excludes',
                  ]}
                  getDraft={() => ({
                    name: form.name,
                    destination: form.destination,
                    location: form.location,
                    duration: form.duration,
                    price: form.price,
                    category: form.category,
                    description: form.description,
                    highlights: form.highlights,
                    includes: form.includes,
                    excludes: form.excludes,
                  })}
                  onApply={(copy) =>
                    setForm((prev) => ({
                      ...prev,
                      price:
                        copy.price != null && copy.price !== ''
                          ? String(copy.price)
                          : prev.price,
                      duration: copy.duration ?? prev.duration,
                      location: copy.location ?? prev.location,
                      destination: copy.destination ?? prev.destination,
                      category: copy.category ?? prev.category,
                      description: copy.description ?? prev.description,
                      highlights: Array.isArray(copy.highlights)
                        ? takeThreeLines(copy.highlights.join('\n'))
                        : prev.highlights,
                      includes: Array.isArray(copy.includes)
                        ? takeThreeLines(copy.includes.join('\n'))
                        : prev.includes,
                      excludes: Array.isArray(copy.excludes)
                        ? takeThreeLines(copy.excludes.join('\n'))
                        : prev.excludes,
                    }))
                  }
                />
              </div>

              <div className="gd-pact-grid3">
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
                <div className="gd-pact-place-field">
                  <span>Location</span>
                  <PlaceSearchField
                    token={token}
                    value={form.location}
                    placeholder="e.g. Sarangkot, Pokhara"
                    onChange={(next) =>
                      setForm((prev) => ({ ...prev, location: next }))
                    }
                  />
                </div>
              </div>

              <label>
                <span>Destination</span>
                <input
                  value={form.destination}
                  onChange={setField('destination')}
                  placeholder="Same as location if blank"
                />
              </label>

              <div className="gd-aslot-form">
                <label>
                  <span>Max participants</span>
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.maxParticipants}
                    onChange={setField('maxParticipants')}
                    placeholder="e.g. 12"
                  />
                </label>
                <label>
                  <span>Time slots (one per line, HH:MM)</span>
                  <textarea
                    required
                    rows={3}
                    value={form.timeSlots}
                    onChange={setField('timeSlots')}
                    placeholder={'09:00\n14:00'}
                  />
                </label>
              </div>

              <label>
                <span>Category</span>
                <select
                  required
                  value={form.category}
                  onChange={setField('category')}
                >
                  <option value="">Select a category</option>
                  {ACTIVITY_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </label>

              <OpsImageField
                label="Activity photo"
                token={token}
                value={form.image}
                onChange={(next) => setForm((p) => ({ ...p, image: next }))}
              />

              <label>
                <span>Description</span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={setField('description')}
                  placeholder="What travellers can expect"
                />
              </label>

              <label>
                <span>What you will do (one per line)</span>
                <textarea
                  rows={3}
                  value={form.highlights}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      highlights: takeThreeLines(e.target.value),
                    }))
                  }
                  placeholder={'Sunrise viewpoint stop\nGuided village walk\nPhoto time at the lake'}
                />
              </label>

              <label>
                <span>Included (one per line)</span>
                <textarea
                  rows={3}
                  value={form.includes}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      includes: takeThreeLines(e.target.value),
                    }))
                  }
                  placeholder={'Guide\nSafety gear\nHotel pickup'}
                />
              </label>

              <label>
                <span>Not included (one per line)</span>
                <textarea
                  rows={3}
                  value={form.excludes}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      excludes: takeThreeLines(e.target.value),
                    }))
                  }
                  placeholder={'Personal expenses\nTravel insurance\nTips'}
                />
              </label>

              <div className="gd-pact-form-actions">
                <button type="submit" className="gd-pact-btn" disabled={saving}>
                  {saving
                    ? 'Saving…'
                    : editingId
                      ? 'Save changes'
                      : 'Create activity'}
                </button>
                <button
                  type="button"
                  className="gd-pact-btn is-ghost"
                  onClick={closeForm}
                >
                  Cancel
                </button>
              </div>
            </form>

            {editingId ? (
              <div className="gd-pact-capacity">
                <h3>Daily capacity</h3>
                <p>
                  Override how many people can book this activity on a specific
                  date.
                </p>
                <form onSubmit={addCapacity} className="gd-pact-cap-form">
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
                  <button type="submit" className="gd-pact-btn is-ghost">
                    <Plus className="h-4 w-4" />
                    Set
                  </button>
                </form>
                {(editingActivity?.capacityPerDate || []).length > 0 ? (
                  <div className="gd-pact-chips">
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
                  <p className="gd-pact-empty" style={{ marginTop: 10 }}>
                    Using default max participants until you set dates.
                  </p>
                )}
              </div>
            ) : null}
            </>
            )}
          </div>
        </div>
      ) : null}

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
