import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import GenerateListingCopyButton from '../../components/ui/GenerateListingCopyButton'
import {
  AdmShell,
  AdmMast,
  AdmFilters,
  AdmTable,
  AdmPager,
  AdmDrawer,
  AdmBadge,
  AdmConfirm,
} from '../../components/admin/AdminPrimitives'

const emptyForm = {
  name: '',
  tagline: '',
  description: '',
  category: 'nature',
  region: 'Nepal',
  province: 'Bagmati',
  image: '',
  latitude: '',
  longitude: '',
  estimatedDailyBudget: '5000',
  isPopular: false,
  isFeatured: false,
}

export default function AdminDestinationsPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [creating, setCreating] = useState(false)
  const [attraction, setAttraction] = useState({ name: '', description: '', image: '' })
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), limit: '20' })
    if (q.trim()) params.set('q', q.trim())
    const { ok, data } = await apiFetch(`/api/admin/destinations?${params}`, {
      token,
    })
    setRows(ok ? data?.items || [] : [])
    setPagination(data?.pagination || { page: 1, pages: 1, total: 0 })
    setLoading(false)
  }, [token, page, q])

  useEffect(() => {
    load()
  }, [load])

  const openEdit = (row) => {
    setCreating(false)
    setSelected(row)
    setForm({
      name: row.name || '',
      tagline: row.tagline || '',
      description: row.description || '',
      category: row.category || 'nature',
      region: row.region || '',
      province: row.province || '',
      image: row.image || '',
      latitude: row.latitude ?? '',
      longitude: row.longitude ?? '',
      estimatedDailyBudget: String(row.estimatedDailyBudget ?? 5000),
      isPopular: Boolean(row.isPopular),
      isFeatured: Boolean(row.isFeatured),
    })
  }

  const save = async () => {
    setBusy(true)
    if (creating) {
      const { ok, data } = await apiFetch('/api/admin/destinations', {
        method: 'POST',
        token,
        body: {
          ...form,
          latitude: form.latitude === '' ? null : Number(form.latitude),
          longitude: form.longitude === '' ? null : Number(form.longitude),
          estimatedDailyBudget: Number(form.estimatedDailyBudget) || 5000,
        },
      })
      setBusy(false)
      if (!ok) {
        toast.error(data?.message || 'Create failed')
        return
      }
      toast.success('Destination created')
      setSelected(null)
      setCreating(false)
      load()
      return
    }

    const { ok, data } = await apiFetch(
      `/api/admin/destinations/${selected._id}`,
      {
        method: 'PATCH',
        token,
        body: {
          ...form,
          latitude: form.latitude === '' ? null : Number(form.latitude),
          longitude: form.longitude === '' ? null : Number(form.longitude),
          estimatedDailyBudget: Number(form.estimatedDailyBudget) || 5000,
        },
      }
    )
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Update failed')
      return
    }
    toast.success('Destination updated')
    setSelected(data.destination)
    load()
  }

  const addAttraction = async () => {
    if (!attraction.name.trim() || !selected) return
    setBusy(true)
    const { ok, data } = await apiFetch(
      `/api/admin/destinations/${selected._id}`,
      {
        method: 'PATCH',
        token,
        body: { attraction },
      }
    )
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not add attraction')
      return
    }
    setAttraction({ name: '', description: '', image: '' })
    setSelected(data.destination)
    toast.success('Attraction added')
    load()
  }

  const removeAttraction = async (id) => {
    setBusy(true)
    const { ok, data } = await apiFetch(
      `/api/admin/destinations/${selected._id}`,
      {
        method: 'PATCH',
        token,
        body: { removeAttractionId: id },
      }
    )
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Could not remove')
      return
    }
    setSelected(data.destination)
    load()
  }

  const deleteDest = async () => {
    setBusy(true)
    const { ok, data } = await apiFetch(
      `/api/admin/destinations/${selected._id}`,
      { method: 'DELETE', token }
    )
    setBusy(false)
    setConfirmDelete(false)
    if (!ok) {
      toast.error(data?.message || 'Delete failed')
      return
    }
    toast.success('Destination deleted')
    setSelected(null)
    load()
  }

  const columns = useMemo(
    () => [
      {
        key: 'name',
        label: 'Destination',
        render: (r) => (
          <div>
            <strong>{r.name}</strong>
            <div className="gd-adm-muted" style={{ padding: 0 }}>
              {r.region} · {r.province}
            </div>
          </div>
        ),
      },
      { key: 'category', label: 'Category' },
      {
        key: 'flags',
        label: 'Flags',
        render: (r) => (
          <span className="gd-adm-actions">
            {r.isPopular ? <AdmBadge tone="warn">Popular</AdmBadge> : null}
            {r.isFeatured ? <AdmBadge tone="good">Featured</AdmBadge> : null}
          </span>
        ),
      },
      {
        key: 'attractions',
        label: 'Attractions',
        render: (r) => r.attractions?.length || 0,
      },
    ],
    []
  )

  const formFields = (
    <div className="gd-adm-dform">
      {[
        ['name', 'Name'],
        ['region', 'Region'],
        ['province', 'Province'],
        ['image', 'Image URL'],
        ['latitude', 'Latitude'],
        ['longitude', 'Longitude'],
        ['estimatedDailyBudget', 'Daily budget (NPR)'],
      ].map(([key, label]) => (
        <div className="gd-adm-field" key={key}>
          <label>{label}</label>
          <input
            value={form[key]}
            onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
          />
        </div>
      ))}
      <div className="gd-adm-field">
        <label>Category</label>
        <select
          value={form.category}
          onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
        >
          {['nature', 'cultural', 'adventure', 'wildlife', 'trekking', 'popular', 'other'].map(
            (c) => (
              <option key={c} value={c}>
                {c}
              </option>
            )
          )}
        </select>
      </div>
      <div className="gd-adm-field is-full">
        <label>Tagline</label>
        <div className="gd-ai-gen-row">
          <GenerateListingCopyButton
            entityType="destination"
            fields={['tagline']}
            label="Generate tagline"
            getDraft={() => ({
              name: form.name,
              destination: form.region,
              location: form.province,
              category: form.category,
              tagline: form.tagline,
              description: form.description,
            })}
            onApply={(copy) =>
              setForm((prev) => ({
                ...prev,
                ...(copy.tagline != null ? { tagline: copy.tagline } : {}),
              }))
            }
          />
        </div>
        <input
          value={form.tagline}
          onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))}
        />
      </div>
      <div className="gd-adm-field is-full">
        <label>Description</label>
        <div className="gd-ai-gen-row">
          <GenerateListingCopyButton
            entityType="destination"
            fields={['description']}
            getDraft={() => ({
              name: form.name,
              destination: form.region,
              location: form.province,
              category: form.category,
              tagline: form.tagline,
              description: form.description,
            })}
            onApply={(copy) =>
              setForm((prev) => ({
                ...prev,
                ...(copy.description != null
                  ? { description: copy.description }
                  : {}),
              }))
            }
          />
        </div>
        <textarea
          value={form.description}
          onChange={(e) =>
            setForm((p) => ({ ...p, description: e.target.value }))
          }
        />
      </div>
      <label className="gd-adm-check">
        <input
          type="checkbox"
          checked={form.isPopular}
          onChange={(e) =>
            setForm((p) => ({ ...p, isPopular: e.target.checked }))
          }
        />
        <span>Popular</span>
      </label>
      <label className="gd-adm-check">
        <input
          type="checkbox"
          checked={form.isFeatured}
          onChange={(e) =>
            setForm((p) => ({ ...p, isFeatured: e.target.checked }))
          }
        />
        <span>Featured</span>
      </label>
    </div>
  )

  return (
    <AdmShell>
      <AdmMast
        title="Destinations"
        subtitle="Catalog, feature flags, attractions, and map coordinates"
        actions={
          <button
            type="button"
            className="gd-adm-btn"
            onClick={() => {
              setCreating(true)
              setSelected({})
              setForm(emptyForm)
            }}
          >
            Add destination
          </button>
        }
      />
      <div className="gd-adm-body">
        <AdmFilters>
          <input
            value={q}
            onChange={(e) => {
              setPage(1)
              setQ(e.target.value)
            }}
            placeholder="Search destinations…"
          />
        </AdmFilters>
        <AdmTable
          columns={columns}
          rows={rows}
          loading={loading}
          empty="No destinations yet."
          onRowClick={openEdit}
        />
        <AdmPager
          page={pagination.page}
          pages={pagination.pages}
          total={pagination.total}
          onChange={setPage}
        />
      </div>

      <AdmDrawer
        open={Boolean(selected)}
        title={creating ? 'New destination' : selected?.name || 'Destination'}
        onClose={() => {
          setSelected(null)
          setCreating(false)
        }}
        wide
        footer={
          <>
            <button
              type="button"
              className="gd-adm-btn"
              disabled={busy}
              onClick={save}
            >
              {creating ? 'Create' : 'Save'}
            </button>
            {!creating && selected?._id ? (
              <button
                type="button"
                className="gd-adm-btn is-danger"
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </button>
            ) : null}
          </>
        }
      >
        {formFields}
        {!creating && selected?._id ? (
          <div className="gd-adm-panel">
            <h2>Attractions</h2>
            {(selected.attractions || []).map((a) => (
              <div className="gd-adm-list-row" key={a._id || a.name}>
                <span>{a.name}</span>
                <button
                  type="button"
                  className="gd-adm-btn is-ghost"
                  onClick={() => removeAttraction(a._id)}
                >
                  Remove
                </button>
              </div>
            ))}
            <div className="gd-adm-field">
              <label>New attraction</label>
              <input
                placeholder="Name"
                value={attraction.name}
                onChange={(e) =>
                  setAttraction((p) => ({ ...p, name: e.target.value }))
                }
              />
            </div>
            <div className="gd-adm-field">
              <label>Description</label>
              <div className="gd-ai-gen-row">
                <GenerateListingCopyButton
                  entityType="attraction"
                  fields={['description']}
                  getDraft={() => ({
                    name: attraction.name,
                    destination: form.name || selected?.name,
                    location: form.region,
                    description: attraction.description,
                  })}
                  onApply={(copy) =>
                    setAttraction((prev) => ({
                      ...prev,
                      ...(copy.description != null
                        ? { description: copy.description }
                        : {}),
                    }))
                  }
                />
              </div>
              <input
                placeholder="Description"
                value={attraction.description}
                onChange={(e) =>
                  setAttraction((p) => ({ ...p, description: e.target.value }))
                }
              />
            </div>
            <button
              type="button"
              className="gd-adm-btn is-ghost"
              onClick={addAttraction}
            >
              Add attraction
            </button>
          </div>
        ) : null}
      </AdmDrawer>

      <AdmConfirm
        open={confirmDelete}
        title="Delete destination?"
        message="This is blocked if hotels, activities, or packages still reference it."
        confirmLabel="Delete"
        loading={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={deleteDest}
      />
    </AdmShell>
  )
}
