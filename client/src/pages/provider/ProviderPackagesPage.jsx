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

const emptyForm = {
  name: '',
  price: '',
  durationDays: '',
  durationLabel: '',
  destination: '',
  description: '',
  image: '',
  inclusions: '',
  exclusions: '',
  includedAccommodation: '',
  includedGuide: '',
  itineraryText: '',
  maxTravellers: '',
}

function itineraryToText(itinerary) {
  if (!Array.isArray(itinerary) || !itinerary.length) return ''
  return itinerary
    .map((row) => {
      const day = row.day || ''
      const title = row.title || ''
      const summary = row.summary || ''
      return `Day ${day}: ${title}${summary ? ` — ${summary}` : ''}`
    })
    .join('\n')
}

function textToItinerary(text) {
  return String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      const match = line.match(/^Day\s*(\d+)\s*:\s*(.+?)(?:\s+[—-]\s+(.+))?$/i)
      if (match) {
        return {
          day: Number(match[1]) || index + 1,
          title: match[2].trim(),
          summary: (match[3] || '').trim(),
        }
      }
      return { day: index + 1, title: line, summary: '' }
    })
}

function packageToForm(pkg) {
  return {
    name: pkg.name || '',
    price: pkg.price ?? '',
    durationDays: pkg.durationDays ?? '',
    durationLabel: pkg.durationLabel || '',
    destination: pkg.destination || pkg.location || '',
    description: pkg.description || '',
    image: pkg.image || '',
    inclusions: Array.isArray(pkg.inclusions)
      ? pkg.inclusions.join('\n')
      : pkg.inclusions || '',
    exclusions: Array.isArray(pkg.exclusions)
      ? pkg.exclusions.join('\n')
      : pkg.exclusions || '',
    includedAccommodation: pkg.includedAccommodation || '',
    includedGuide: pkg.includedGuide || '',
    itineraryText: itineraryToText(pkg.itinerary),
    maxTravellers: pkg.maxTravellers ?? '',
  }
}

function packageId(pkg) {
  return pkg?._id || pkg?.id
}

function packageLines(value) {
  if (Array.isArray(value)) return value.filter(Boolean)
  return String(value || '')
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function packagePublicPath(pkg) {
  const slug = String(pkg?.slug || '').trim()
  const status = String(pkg?.listingStatus || 'approved').toLowerCase()
  if (!slug || status !== 'approved') return ''
  return `/packages/${encodeURIComponent(slug)}`
}

export default function ProviderPackagesPage() {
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
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/provider/packages', { token })
    setItems(ok ? data?.items || [] : [])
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
    return items.filter((pkg) => {
      const hay = [
        pkg.name,
        pkg.destination,
        pkg.location,
        pkg.durationLabel,
        pkg.listingStatus,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return hay.includes(q)
    })
  }, [items, query])

  const setField = (key) => (e) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }))

  const openAdd = () => {
    setEditingId(null)
    setFormMode('edit')
    setViewItem(null)
    setForm(emptyForm)
    setFormOpen(true)
  }

  const startView = (pkg) => {
    setEditingId(packageId(pkg))
    setFormMode('view')
    setViewItem(pkg)
    setForm(packageToForm(pkg))
    setFormOpen(true)
  }

  const startEdit = (pkg) => {
    setEditingId(packageId(pkg))
    setFormMode('edit')
    setViewItem(null)
    setForm(packageToForm(pkg))
    setFormOpen(true)
  }

  const buildBody = () => {
    const days = Number(form.durationDays) || 1
    return {
      name: form.name.trim(),
      price: Number(form.price) || 0,
      durationDays: days,
      durationLabel:
        form.durationLabel.trim() ||
        (days === 1 ? '1 Day' : `${days} Days`),
      destination: form.destination.trim(),
      description: form.description,
      image: form.image,
      location: form.destination.trim(),
      inclusions: form.inclusions,
      exclusions: form.exclusions,
      includedAccommodation: form.includedAccommodation,
      includedGuide: form.includedGuide,
      itinerary: textToItinerary(form.itineraryText),
      maxTravellers: Number(form.maxTravellers) || 0,
    }
  }

  const save = async (e) => {
    e.preventDefault()
    if (!(Number(form.maxTravellers) > 0)) {
      toast.error('Set package capacity')
      return
    }
    setSaving(true)
    const body = buildBody()
    const { ok, data } = editingId
      ? await apiFetch(`/api/provider/packages/${editingId}`, {
          method: 'PUT',
          token,
          body,
        })
      : await apiFetch('/api/provider/packages', {
          method: 'POST',
          token,
          body,
        })
    setSaving(false)
    if (!ok) {
      toast.error(data?.message || 'Could not save package')
      return
    }
    toast.success(editingId ? 'Package updated' : 'Package created')
    closeForm()
    load()
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    const id = packageId(deleteTarget)
    const { ok, data } = await apiFetch(`/api/provider/packages/${id}`, {
      method: 'DELETE',
      token,
    })
    setDeleting(false)
    if (!ok) {
      toast.error(data?.message || 'Could not delete')
      return
    }
    toast.success('Package deleted')
    if (String(editingId) === String(id)) closeForm()
    setDeleteTarget(null)
    load()
  }

  return (
    <div className="gd-ppkg">
      <header className="gd-guide-bookings-mast">
        <div>
          <span className="gd-guide-bookings-kicker">Inventory</span>
          <h1>Packages</h1>
          <p>Build multi-day trip packages travellers can book</p>
        </div>
        <div className="gd-guide-bookings-mast-actions">
          <div className="gd-ppkg-head-meta">
            <strong>{items.length}</strong>
            <em>package{items.length === 1 ? '' : 's'}</em>
          </div>
          <button type="button" className="gd-ppkg-btn" onClick={openAdd}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add package
          </button>
        </div>
      </header>

      <div className="gd-ppkg-board">
        <section className="gd-ppkg-list">
          <div className="gd-ppkg-panel-head">
            <h2>Listings</h2>
            <label className="gd-ppkg-search">
              <Search className="h-4 w-4" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search packages…"
              />
            </label>
          </div>

          {loading ? (
            <p className="gd-ppkg-empty">Loading packages…</p>
          ) : filtered.length === 0 ? (
            <p className="gd-ppkg-empty">
              {items.length === 0
                ? 'No packages yet. Create your first trip package.'
                : 'No packages match your search.'}
            </p>
          ) : (
            <ul className="gd-ppkg-cards">
              {filtered.map((pkg) => {
                const id = packageId(pkg)
                const active = String(editingId) === String(id)
                return (
                  <li
                    key={id}
                    className={`gd-ppkg-card${active ? ' is-active' : ''}`}
                  >
                    <div className="gd-ppkg-card-media">
                      {pkg.image ? (
                        <img src={pkg.image} alt="" />
                      ) : (
                        <span>No photo</span>
                      )}
                    </div>
                    <div className="gd-ppkg-card-body">
                      <div className="gd-ppkg-card-top">
                        <h3>{pkg.name}</h3>
                        <StatusBadge status={pkg.listingStatus || 'approved'} />
                      </div>
                      <p>
                        NPR {Number(pkg.price || 0).toLocaleString()} ·{' '}
                        {pkg.durationLabel || `${pkg.durationDays || 1}d`} ·{' '}
                        {pkg.destination || pkg.location || '—'}
                      </p>
                      {pkg.description ? (
                        <p className="gd-ppkg-card-note">
                          {String(pkg.description).slice(0, 90)}
                          {String(pkg.description).length > 90 ? '…' : ''}
                        </p>
                      ) : null}
                      <div className="gd-ppkg-card-acts">
                        <button type="button" onClick={() => startView(pkg)}>
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </button>
                        <button type="button" onClick={() => startEdit(pkg)}>
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          className="is-danger"
                          onClick={() => setDeleteTarget(pkg)}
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
          className="gd-ppkg-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="gd-ppkg-dialog-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) closeForm()
          }}
        >
          <div className="gd-ppkg-dialog">
            <div className="gd-ppkg-dialog-head">
              <h2 id="gd-ppkg-dialog-title">
                {formMode === 'view'
                  ? 'View package'
                  : editingId
                    ? 'Edit package'
                    : 'Add package'}
              </h2>
              <button
                type="button"
                className="gd-ppkg-dialog-close"
                onClick={closeForm}
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formMode === 'view' && viewItem ? (
              <div className="gd-ppkg-view">
                {viewItem.image ? (
                  <img
                    className="gd-ppkg-view-photo"
                    src={resolveMediaUrl(viewItem.image)}
                    alt=""
                  />
                ) : (
                  <p className="gd-ppkg-view-empty">No photo</p>
                )}
                <div className="gd-ppkg-view-grid">
                  <div className="gd-ppkg-view-item is-full">
                    <span>Name</span>
                    <strong>{viewItem.name || '—'}</strong>
                  </div>
                  <div className="gd-ppkg-view-item">
                    <span>Status</span>
                    <strong>
                      <StatusBadge status={viewItem.listingStatus || 'approved'} />
                    </strong>
                  </div>
                  <div className="gd-ppkg-view-item">
                    <span>Price</span>
                    <strong>
                      NPR {Number(viewItem.price || 0).toLocaleString()}
                    </strong>
                  </div>
                  <div className="gd-ppkg-view-item">
                    <span>Duration</span>
                    <strong>
                      {viewItem.durationLabel ||
                        `${viewItem.durationDays || 1} day${
                          Number(viewItem.durationDays) === 1 ? '' : 's'
                        }`}
                    </strong>
                  </div>
                  <div className="gd-ppkg-view-item is-full">
                    <span>Destination</span>
                    <strong>{viewItem.destination || viewItem.location || '—'}</strong>
                  </div>
                  <div className="gd-ppkg-view-item">
                    <span>Capacity</span>
                    <strong>
                      {Number(viewItem.maxTravellers) > 0
                        ? `Max ${viewItem.maxTravellers} travellers`
                        : 'Not set'}
                    </strong>
                  </div>
                </div>
                <div className="gd-ppkg-view-block">
                  <span>Description</span>
                  <p>{viewItem.description || '—'}</p>
                </div>
                <div className="gd-ppkg-view-block">
                  <span>Inclusions</span>
                  {packageLines(viewItem.inclusions).length ? (
                    <ul>
                      {packageLines(viewItem.inclusions).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>—</p>
                  )}
                </div>
                <div className="gd-ppkg-view-block">
                  <span>Exclusions</span>
                  {packageLines(viewItem.exclusions).length ? (
                    <ul>
                      {packageLines(viewItem.exclusions).map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p>—</p>
                  )}
                </div>
                <div className="gd-ppkg-view-block">
                  <span>Included accommodation</span>
                  <p>{viewItem.includedAccommodation || '—'}</p>
                </div>
                <div className="gd-ppkg-view-block">
                  <span>Included guide</span>
                  <p>{viewItem.includedGuide || '—'}</p>
                </div>
                <div className="gd-ppkg-view-block">
                  <span>Day-by-day itinerary</span>
                  {packageLines(itineraryToText(viewItem.itinerary)).length ? (
                    <ul>
                      {packageLines(itineraryToText(viewItem.itinerary)).map(
                        (item) => (
                          <li key={item}>{item}</li>
                        )
                      )}
                    </ul>
                  ) : (
                    <p>—</p>
                  )}
                </div>
                <div className="gd-ppkg-form-actions">
                  {packagePublicPath(viewItem) ? (
                    <Link
                      className="gd-ppkg-btn"
                      to={packagePublicPath(viewItem)}
                    >
                      Open public page
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    className="gd-ppkg-btn is-ghost"
                    onClick={() => startEdit(viewItem)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="gd-ppkg-btn is-ghost"
                    onClick={closeForm}
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
            <form onSubmit={save} className="gd-ppkg-form">
              <label>
                <span>Name</span>
                <input
                  required
                  value={form.name}
                  onChange={setField('name')}
                  placeholder="e.g. Annapurna Base Camp trek"
                />
              </label>
              <div className="gd-ai-gen-row">
                <GenerateListingCopyButton
                  entityType="package"
                  fields={[
                    'price',
                    'durationDays',
                    'durationLabel',
                    'destination',
                    'description',
                    'inclusions',
                    'exclusions',
                    'includedAccommodation',
                    'includedGuide',
                    'itinerary',
                  ]}
                  getDraft={() => ({
                    name: form.name,
                    destination: form.destination,
                    durationDays: form.durationDays,
                    durationLabel: form.durationLabel,
                    price: form.price,
                    description: form.description,
                    inclusions: form.inclusions,
                    exclusions: form.exclusions,
                    includedAccommodation: form.includedAccommodation,
                    includedGuide: form.includedGuide,
                    itinerary: textToItinerary(form.itineraryText),
                  })}
                  onApply={(copy) =>
                    setForm((prev) => ({
                      ...prev,
                      price:
                        copy.price != null && copy.price !== ''
                          ? String(copy.price)
                          : prev.price,
                      durationDays:
                        copy.durationDays != null && copy.durationDays !== ''
                          ? String(copy.durationDays)
                          : prev.durationDays,
                      durationLabel: copy.durationLabel ?? prev.durationLabel,
                      destination: copy.destination ?? prev.destination,
                      description: copy.description ?? prev.description,
                      inclusions: Array.isArray(copy.inclusions)
                        ? copy.inclusions.join('\n')
                        : prev.inclusions,
                      exclusions: Array.isArray(copy.exclusions)
                        ? copy.exclusions.join('\n')
                        : prev.exclusions,
                      includedAccommodation:
                        copy.includedAccommodation ?? prev.includedAccommodation,
                      includedGuide: copy.includedGuide ?? prev.includedGuide,
                      itineraryText: Array.isArray(copy.itinerary)
                        ? itineraryToText(copy.itinerary)
                        : prev.itineraryText,
                    }))
                  }
                />
              </div>

              <div className="gd-ppkg-grid2">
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
                  <span>Duration (days)</span>
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.durationDays}
                    onChange={setField('durationDays')}
                  />
                </label>
              </div>

              <label>
                <span>Max travellers</span>
                <input
                  required
                  type="number"
                  min="1"
                  value={form.maxTravellers}
                  onChange={setField('maxTravellers')}
                  placeholder="e.g. 12"
                />
              </label>

              <label>
                <span>Duration label</span>
                <input
                  value={form.durationLabel}
                  onChange={setField('durationLabel')}
                  placeholder="Optional — e.g. 7 Days / 6 Nights"
                />
              </label>

              <label>
                <span>Destination</span>
                <input
                  required
                  value={form.destination}
                  onChange={setField('destination')}
                  placeholder="Annapurna"
                />
              </label>

              <OpsImageField
                label="Package photo"
                token={token}
                value={form.image}
                onChange={(next) => setForm((p) => ({ ...p, image: next }))}
              />

              <label>
                <span>Description</span>
                <textarea
                  rows={4}
                  value={form.description}
                  onChange={setField('description')}
                  placeholder="Itinerary highlights and what’s included"
                />
              </label>

              <label>
                <span>Inclusions (one per line)</span>
                <textarea
                  rows={3}
                  value={form.inclusions}
                  onChange={setField('inclusions')}
                  placeholder="Airport pickup&#10;Breakfast&#10;Guide"
                />
              </label>

              <label>
                <span>Exclusions (one per line)</span>
                <textarea
                  rows={3}
                  value={form.exclusions}
                  onChange={setField('exclusions')}
                  placeholder="Flights&#10;Travel insurance"
                />
              </label>

              <label>
                <span>Included accommodation</span>
                <input
                  value={form.includedAccommodation}
                  onChange={setField('includedAccommodation')}
                  placeholder="e.g. Twin-share lodges / 3-star hotel"
                />
              </label>

              <label>
                <span>Included guide</span>
                <input
                  value={form.includedGuide}
                  onChange={setField('includedGuide')}
                  placeholder="e.g. Licensed local trek guide"
                />
              </label>

              <label>
                <span>Day-by-day itinerary</span>
                <textarea
                  rows={5}
                  value={form.itineraryText}
                  onChange={setField('itineraryText')}
                  placeholder="Day 1: Arrival — Welcome briefing&#10;Day 2: Trek start — Scenic trail walk"
                />
              </label>

              <div className="gd-ppkg-form-actions">
                <button type="submit" className="gd-ppkg-btn" disabled={saving}>
                  {saving
                    ? 'Saving…'
                    : editingId
                      ? 'Save changes'
                      : 'Create package'}
                </button>
                <button
                  type="button"
                  className="gd-ppkg-btn is-ghost"
                  onClick={closeForm}
                >
                  Cancel
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete package?"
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
