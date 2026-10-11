import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Search, Trash2 } from 'lucide-react'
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
  }
}

function packageId(pkg) {
  return pkg?._id || pkg?.id
}

export default function ProviderPackagesPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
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

  const resetEditor = () => {
    setEditingId(null)
    setForm(emptyForm)
  }

  const startEdit = (pkg) => {
    setEditingId(packageId(pkg))
    setForm(packageToForm(pkg))
    window.scrollTo({ top: 0, behavior: 'smooth' })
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
    }
  }

  const save = async (e) => {
    e.preventDefault()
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
    resetEditor()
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
    if (String(editingId) === String(id)) resetEditor()
    setDeleteTarget(null)
    load()
  }

  return (
    <div className="gd-prov-inv">
      <header className="gd-prov-inv-head">
        <div>
          <span>Inventory</span>
          <h1>Packages</h1>
          <p>Build multi-day trip packages travellers can book</p>
        </div>
        <div className="gd-prov-inv-head-meta">
          <strong>{items.length}</strong>
          <em>package{items.length === 1 ? '' : 's'}</em>
        </div>
      </header>

      <div className="gd-prov-inv-board">
        <section className="gd-prov-inv-editor">
          <div className="gd-prov-inv-panel-head">
            <h2>{editingId ? 'Edit package' : 'Add package'}</h2>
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
                placeholder="e.g. Annapurna Base Camp trek"
              />
            </label>

            <div className="gd-prov-inv-grid2">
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
              <div className="gd-ai-gen-row">
                <GenerateListingCopyButton
                  entityType="package"
                  fields={[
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

            <div className="gd-prov-inv-form-actions">
              <button type="submit" className="gd-ops-btn" disabled={saving}>
                {saving
                  ? 'Saving…'
                  : editingId
                    ? 'Save changes'
                    : 'Create package'}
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
        </section>

        <section className="gd-prov-inv-list">
          <div className="gd-prov-inv-panel-head">
            <h2>Listings</h2>
            <label className="gd-prov-inv-search">
              <Search className="h-4 w-4" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search packages…"
              />
            </label>
          </div>

          {loading ? (
            <p className="gd-ops-empty">Loading packages…</p>
          ) : filtered.length === 0 ? (
            <p className="gd-ops-empty">
              {items.length === 0
                ? 'No packages yet. Create your first trip package.'
                : 'No packages match your search.'}
            </p>
          ) : (
            <ul className="gd-prov-inv-cards">
              {filtered.map((pkg) => {
                const id = packageId(pkg)
                const active = String(editingId) === String(id)
                return (
                  <li
                    key={id}
                    className={`gd-prov-inv-card${active ? ' is-active' : ''}`}
                  >
                    <div className="gd-prov-inv-card-media">
                      {pkg.image ? (
                        <img src={pkg.image} alt="" />
                      ) : (
                        <span>No photo</span>
                      )}
                    </div>
                    <div className="gd-prov-inv-card-body">
                      <div className="gd-prov-inv-card-top">
                        <h3>{pkg.name}</h3>
                        <StatusBadge status={pkg.listingStatus || 'approved'} />
                      </div>
                      <p>
                        NPR {Number(pkg.price || 0).toLocaleString()} ·{' '}
                        {pkg.durationLabel || `${pkg.durationDays || 1}d`} ·{' '}
                        {pkg.destination || pkg.location || '—'}
                      </p>
                      {pkg.description ? (
                        <p className="gd-prov-inv-card-note">
                          {String(pkg.description).slice(0, 90)}
                          {String(pkg.description).length > 90 ? '…' : ''}
                        </p>
                      ) : null}
                      <div className="gd-prov-inv-card-acts">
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
