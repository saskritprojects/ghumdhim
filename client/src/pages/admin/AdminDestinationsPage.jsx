import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import GenerateListingCopyButton from '../../components/ui/GenerateListingCopyButton'
import { OpsImageField } from '../../components/ui/OpsImageField'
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
  gallery: [''],
  mapQuery: '',
  mappedLabel: '',
  estimatedDailyBudget: '',
  isPopular: false,
  isFeatured: false,
}

const emptyPlace = {
  name: '',
  description: '',
  image: '',
  mapQuery: '',
  mappedLabel: '',
}

function uniqueImages(list) {
  const seen = new Set()
  const out = []
  for (const item of list || []) {
    const src = String(item || '').trim()
    if (!src || seen.has(src)) continue
    seen.add(src)
    out.push(src)
  }
  return out
}

function placesFromRow(row) {
  const source =
    Array.isArray(row?.attractions) && row.attractions.length
      ? row.attractions
      : Array.isArray(row?.highlights)
        ? row.highlights
        : []
  return source
    .map((item) => ({
      _id: item._id || '',
      name: item.name || '',
      description: item.description || '',
      image: item.image || '',
      mapQuery: item.mapQuery || item.name || '',
      mappedLabel:
        item.latitude != null && item.longitude != null
          ? item.mapQuery || item.name || 'Mapped'
          : '',
    }))
    .filter((item) => item.name)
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
  const [places, setPlaces] = useState([])
  const [creating, setCreating] = useState(false)
  const [draftPlace, setDraftPlace] = useState(emptyPlace)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [finding, setFinding] = useState('')
  const [destMatches, setDestMatches] = useState([])
  const [placeMatches, setPlaceMatches] = useState({})
  const [draftMatches, setDraftMatches] = useState([])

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
      gallery: uniqueImages([row.image, ...(row.gallery || [])]).length
        ? uniqueImages([row.image, ...(row.gallery || [])])
        : [''],
      mapQuery:
        row.mapQuery ||
        [row.name, row.region, row.province, 'Nepal'].filter(Boolean).join(', '),
      mappedLabel:
        row.latitude != null && row.longitude != null
          ? row.mapQuery || row.name || 'Mapped'
          : '',
      estimatedDailyBudget:
        Number(row.estimatedDailyBudget) > 0
          ? String(row.estimatedDailyBudget)
          : '',
      isPopular: Boolean(row.isPopular),
      isFeatured: Boolean(row.isFeatured),
    })
    setPlaces(placesFromRow(row))
    setDraftPlace(emptyPlace)
    setDestMatches([])
    setPlaceMatches({})
    setDraftMatches([])
  }

  const payload = () => {
    const gallery = uniqueImages(form.gallery || [])
    return {
      ...form,
      image: gallery[0] || '',
      gallery,
      mapQuery:
        String(form.mapQuery || '').trim() ||
        [form.name, form.region, form.province, 'Nepal'].filter(Boolean).join(', '),
      estimatedDailyBudget: Number(form.estimatedDailyBudget) || null,
      attractions: places.map((place) => ({
        name: place.name,
        description: place.description,
        image: place.image,
        mapQuery:
          String(place.mapQuery || '').trim() ||
          [place.name, form.name, 'Nepal'].filter(Boolean).join(', '),
      })),
    }
  }

  const save = async () => {
    if (!uniqueImages(form.gallery || []).length) {
      toast.error('Add a destination image first')
      return
    }
    setBusy(true)
    if (creating) {
      const { ok, data } = await apiFetch('/api/admin/destinations', {
        method: 'POST',
        token,
        body: payload(),
      })
      setBusy(false)
      if (!ok) {
        toast.error(data?.message || 'Create failed')
        return
      }
      toast.success('Destination saved')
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
        body: payload(),
      }
    )
    setBusy(false)
    if (!ok) {
      toast.error(data?.message || 'Update failed')
      return
    }
    toast.success('Destination saved')
    setSelected(null)
    setCreating(false)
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

  const searchLocation = async (query) => {
    const q = String(query || '').trim()
    if (!q) {
      toast.error('Enter a place name to search')
      return []
    }
    const { ok, data } = await apiFetch(
      `/api/weather/geocode?q=${encodeURIComponent(q)}`,
      { token }
    )
    if (!ok) {
      toast.error(data?.message || 'Could not find that place')
      return []
    }
    return data?.items || []
  }

  const findDestinationLocation = async () => {
    setFinding('destination')
    const matches = await searchLocation(
      form.mapQuery || [form.name, form.region, 'Nepal'].filter(Boolean).join(', ')
    )
    setFinding('')
    setDestMatches(matches)
    if (matches[0]) {
      setForm((prev) => ({
        ...prev,
        mapQuery: matches[0].name || prev.mapQuery,
        mappedLabel: matches[0].name || 'Mapped',
      }))
      toast.success(`Mapped to ${matches[0].name || 'the searched place'}`)
    }
  }

  const findDraftLocation = async () => {
    setFinding('draft')
    const matches = await searchLocation(
      draftPlace.mapQuery ||
        [draftPlace.name, form.name, 'Nepal'].filter(Boolean).join(', ')
    )
    setFinding('')
    setDraftMatches(matches)
    if (matches[0]) {
      setDraftPlace((prev) => ({
        ...prev,
        mapQuery: matches[0].name || prev.mapQuery,
        mappedLabel: matches[0].name || 'Mapped',
      }))
    }
  }

  const findPlaceLocation = async (index) => {
    const place = places[index]
    if (!place) return
    setFinding(`place-${index}`)
    const matches = await searchLocation(
      place.mapQuery || [place.name, form.name, 'Nepal'].filter(Boolean).join(', ')
    )
    setFinding('')
    setPlaceMatches((prev) => ({ ...prev, [index]: matches }))
    if (matches[0]) {
      setPlaces((prev) =>
        prev.map((item, i) =>
          i === index
            ? {
                ...item,
                mapQuery: matches[0].name || item.mapQuery,
                mappedLabel: matches[0].name || 'Mapped',
              }
            : item
        )
      )
    }
  }

  const setDestinationImage = (index, url) => {
    setForm((prev) => {
      const gallery = [...(prev.gallery || [])]
      gallery[index] = url
      return {
        ...prev,
        gallery,
        image: uniqueImages(gallery)[0] || '',
      }
    })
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
        key: 'linkedCounts',
        label: 'Linked data',
        render: (r) => {
          const counts = r.linkedCounts || {
            hotels: 0,
            activities: 0,
            packages: 0,
            total: 0,
          }
          if (!counts.total) {
            return <AdmBadge tone="good">None</AdmBadge>
          }
          const parts = []
          if (counts.hotels) {
            parts.push(`${counts.hotels} hotel${counts.hotels === 1 ? '' : 's'}`)
          }
          if (counts.activities) {
            parts.push(
              `${counts.activities} activit${counts.activities === 1 ? 'y' : 'ies'}`
            )
          }
          if (counts.packages) {
            parts.push(
              `${counts.packages} package${counts.packages === 1 ? '' : 's'}`
            )
          }
          return (
            <div>
              <AdmBadge tone="warn">In use</AdmBadge>
              <div className="gd-adm-muted" style={{ padding: 0, marginTop: 4 }}>
                {parts.join(', ')}
              </div>
            </div>
          )
        },
      },
      {
        key: 'attractions',
        label: 'Places',
        render: (r) => r.attractions?.length || r.highlights?.length || 0,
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
        <label>Map location</label>
        <p className="gd-adm-muted" style={{ padding: 0, marginBottom: 8 }}>
          Type a place name such as Phewa Lake, Pokhara. The map pin is found
          automatically.
        </p>
        <div className="gd-adm-locate">
          <input
            value={form.mapQuery}
            placeholder="Search place name"
            onChange={(e) => {
              setDestMatches([])
              setForm((p) => ({
                ...p,
                mapQuery: e.target.value,
                mappedLabel: '',
              }))
            }}
          />
          <button
            type="button"
            className="gd-adm-btn is-ghost"
            disabled={finding === 'destination'}
            onClick={findDestinationLocation}
          >
            {finding === 'destination' ? 'Finding…' : 'Find on map'}
          </button>
        </div>
        {form.mappedLabel ? (
          <p className="gd-adm-locate-ok">Mapped to {form.mappedLabel}</p>
        ) : null}
        {destMatches.length > 1 ? (
          <div className="gd-adm-locate-list">
            {destMatches.map((match) => (
              <button
                type="button"
                key={`${match.name}-${match.latitude}-${match.longitude}`}
                onClick={() => {
                  setForm((prev) => ({
                    ...prev,
                    mapQuery: match.name || prev.mapQuery,
                    mappedLabel: match.name || 'Mapped',
                  }))
                  setDestMatches([])
                }}
              >
                {match.name}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div className="gd-adm-field is-full">
        <label>Destination images</label>
        <p className="gd-adm-muted" style={{ padding: 0, marginBottom: 8 }}>
          The first photo is the cover. Extra photos appear in the gallery.
          Each destination keeps its own images.
        </p>
        {(form.gallery?.length ? form.gallery : ['']).map((src, index) => (
          <div className="gd-adm-gallery-item" key={`${selected?._id || 'new'}-${index}`}>
            <OpsImageField
              key={`image-${selected?._id || 'new'}-${index}`}
              value={src}
              token={token}
              label={
                index === 0
                  ? `${form.name || 'Destination'} cover`
                  : `${form.name || 'Destination'} photo ${index + 1}`
              }
              onChange={(url) => setDestinationImage(index, url)}
            />
            {(form.gallery || []).length > 1 ? (
              <button
                type="button"
                className="gd-adm-btn is-ghost"
                onClick={() =>
                  setForm((prev) => {
                    const gallery = (prev.gallery || []).filter((_, i) => i !== index)
                    return {
                      ...prev,
                      gallery: gallery.length ? gallery : [''],
                      image: uniqueImages(gallery)[0] || '',
                    }
                  })
                }
              >
                Remove photo
              </button>
            ) : null}
          </div>
        ))}
        <button
          type="button"
          className="gd-adm-btn is-ghost"
          onClick={() =>
            setForm((prev) => ({
              ...prev,
              gallery: [...(prev.gallery?.length ? prev.gallery : ['']), ''],
            }))
          }
        >
          Add photo
        </button>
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
        subtitle="Catalog, photos, places to see, and map coordinates"
        actions={
          <button
            type="button"
            className="gd-adm-btn"
            onClick={() => {
              setCreating(true)
              setSelected({})
              setForm(emptyForm)
              setPlaces([])
              setDraftPlace(emptyPlace)
              setDraftMatches([])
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
        <div className="gd-adm-panel">
          <h2>Places to see</h2>
          <p className="gd-adm-muted" style={{ padding: 0, marginBottom: 10 }}>
            Edit each place for this destination. Saving updates the public
            Places to see section.
          </p>
          {places.map((place, index) => (
            <div className="gd-adm-place" key={place._id || `place-${index}`}>
              <div className="gd-adm-field">
                <label>Place name</label>
                <input
                  value={place.name}
                  onChange={(e) =>
                    setPlaces((prev) =>
                      prev.map((item, i) =>
                        i === index ? { ...item, name: e.target.value } : item
                      )
                    )
                  }
                />
              </div>
              <div className="gd-adm-field">
                <label>Description</label>
                <input
                  value={place.description}
                  onChange={(e) =>
                    setPlaces((prev) =>
                      prev.map((item, i) =>
                        i === index
                          ? { ...item, description: e.target.value }
                          : item
                      )
                    )
                  }
                />
              </div>
              <div className="gd-adm-field">
                <label>Place image</label>
                <OpsImageField
                  key={`place-${selected?._id || 'new'}-${place._id || index}`}
                  value={place.image}
                  token={token}
                  label={place.name || `Place ${index + 1}`}
                  onChange={(url) =>
                    setPlaces((prev) =>
                      prev.map((item, i) =>
                        i === index ? { ...item, image: url } : item
                      )
                    )
                  }
                />
              </div>
              <div className="gd-adm-field">
                <label>Map location</label>
                <div className="gd-adm-locate">
                  <input
                    value={place.mapQuery}
                    placeholder={`${place.name || 'Place'}, ${form.name || 'destination'}, Nepal`}
                    onChange={(e) => {
                      setPlaceMatches((prev) => ({ ...prev, [index]: [] }))
                      setPlaces((prev) =>
                        prev.map((item, i) =>
                          i === index
                            ? {
                                ...item,
                                mapQuery: e.target.value,
                                mappedLabel: '',
                              }
                            : item
                        )
                      )
                    }}
                  />
                  <button
                    type="button"
                    className="gd-adm-btn is-ghost"
                    disabled={finding === `place-${index}`}
                    onClick={() => findPlaceLocation(index)}
                  >
                    {finding === `place-${index}` ? 'Finding…' : 'Find on map'}
                  </button>
                </div>
                {place.mappedLabel ? (
                  <p className="gd-adm-locate-ok">Mapped to {place.mappedLabel}</p>
                ) : null}
                {(placeMatches[index] || []).length > 1 ? (
                  <div className="gd-adm-locate-list">
                    {placeMatches[index].map((match) => (
                      <button
                        type="button"
                        key={`${match.name}-${match.latitude}-${match.longitude}`}
                        onClick={() => {
                          setPlaces((prev) =>
                            prev.map((item, i) =>
                              i === index
                                ? {
                                    ...item,
                                    mapQuery: match.name || item.mapQuery,
                                    mappedLabel: match.name || 'Mapped',
                                  }
                                : item
                            )
                          )
                          setPlaceMatches((prev) => ({ ...prev, [index]: [] }))
                        }}
                      >
                        {match.name}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <button
                type="button"
                className="gd-adm-btn is-ghost"
                onClick={() =>
                  setPlaces((prev) => prev.filter((_, i) => i !== index))
                }
              >
                Remove place
              </button>
            </div>
          ))}
          <div className="gd-adm-place">
            <div className="gd-adm-field">
              <label>New place</label>
              <input
                placeholder="Name"
                value={draftPlace.name}
                onChange={(e) =>
                  setDraftPlace((p) => ({ ...p, name: e.target.value }))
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
                    name: draftPlace.name,
                    destination: form.name || selected?.name,
                    location: form.region,
                    description: draftPlace.description,
                  })}
                  onApply={(copy) =>
                    setDraftPlace((prev) => ({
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
                value={draftPlace.description}
                onChange={(e) =>
                  setDraftPlace((p) => ({ ...p, description: e.target.value }))
                }
              />
            </div>
            <div className="gd-adm-field">
              <label>Place image</label>
              <OpsImageField
                key={`draft-place-${selected?._id || 'new'}`}
                value={draftPlace.image}
                token={token}
                label="New place image"
                onChange={(url) =>
                  setDraftPlace((p) => ({ ...p, image: url }))
                }
              />
            </div>
            <div className="gd-adm-field">
              <label>Map location</label>
              <div className="gd-adm-locate">
                <input
                  placeholder="Place name for the map"
                  value={draftPlace.mapQuery}
                  onChange={(e) => {
                    setDraftMatches([])
                    setDraftPlace((p) => ({
                      ...p,
                      mapQuery: e.target.value,
                      mappedLabel: '',
                    }))
                  }}
                />
                <button
                  type="button"
                  className="gd-adm-btn is-ghost"
                  disabled={finding === 'draft'}
                  onClick={findDraftLocation}
                >
                  {finding === 'draft' ? 'Finding…' : 'Find on map'}
                </button>
              </div>
              {draftPlace.mappedLabel ? (
                <p className="gd-adm-locate-ok">Mapped to {draftPlace.mappedLabel}</p>
              ) : null}
              {draftMatches.length > 1 ? (
                <div className="gd-adm-locate-list">
                  {draftMatches.map((match) => (
                    <button
                      type="button"
                      key={`${match.name}-${match.latitude}-${match.longitude}`}
                      onClick={() => {
                        setDraftPlace((prev) => ({
                          ...prev,
                          mapQuery: match.name || prev.mapQuery,
                          mappedLabel: match.name || 'Mapped',
                        }))
                        setDraftMatches([])
                      }}
                    >
                      {match.name}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              className="gd-adm-btn is-ghost"
              onClick={() => {
                if (!draftPlace.name.trim()) return
                setPlaces((prev) => [
                  ...prev,
                  { ...draftPlace, name: draftPlace.name.trim() },
                ])
                setDraftPlace(emptyPlace)
                setDraftMatches([])
              }}
            >
              Add place
            </button>
          </div>
        </div>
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
