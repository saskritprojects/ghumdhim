import { useCallback, useEffect, useState } from 'react'
import { Check, Home, RefreshCw, RotateCcw, Save, Search } from 'lucide-react'
import {
  AdmMast,
  AdmShell,
} from '../../components/admin/AdminPrimitives'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'
import { resolveMediaUrl } from '../../utils/mediaUrl'

const SECTION_LABELS = {
  destination: 'Popular destinations',
  hotel: 'Featured hotels',
  guide: 'Recommended guides',
  activity: 'Popular activities',
  package: 'Featured packages',
}

function itemMeta(type, item) {
  if (type === 'destination') return item.region || item.category || 'Destination'
  return (
    item.destination ||
    item.location ||
    (item.rating ? `${Number(item.rating).toFixed(1)} rating` : 'Listing')
  )
}

function sameIdSet(a = [], b = []) {
  if (a.length !== b.length) return false
  const setA = new Set(a)
  return b.every((id) => setA.has(id))
}

function extractSelectedIds(section) {
  if (Array.isArray(section?.selectedIds)) return section.selectedIds.map(String)
  return (section?.items || [])
    .filter((item) => item.selected)
    .map((item) => String(item._id))
}

export default function AdminHomeContentPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [sections, setSections] = useState({})
  const [drafts, setDrafts] = useState({})
  const [loading, setLoading] = useState(true)
  const [savingType, setSavingType] = useState('')
  const [query, setQuery] = useState('')

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    const { ok, data } = await apiFetch('/api/admin/home-content', {
      token,
      cache: 'no-store',
    })
    if (ok) {
      const nextSections = data.sections || {}
      setSections(nextSections)
      const nextDrafts = {}
      Object.entries(nextSections).forEach(([type, sec]) => {
        nextDrafts[type] = extractSelectedIds(sec)
      })
      setDrafts(nextDrafts)
    } else {
      toast.error(data?.message || 'Could not load home content')
    }
    setLoading(false)
  }, [token, toast])

  useEffect(() => {
    load()
  }, [load])

  const toggleSelect = (type, item, max) => {
    const id = String(item._id)
    setDrafts((current) => {
      const list = current[type] || []
      if (list.includes(id)) {
        return { ...current, [type]: list.filter((entry) => entry !== id) }
      }
      if (list.length >= max) {
        toast.info(`Maximum ${max} selected — unselect one first.`)
        return current
      }
      return { ...current, [type]: [...list, id] }
    })
  }

  const resetSection = (type) => {
    const saved = extractSelectedIds(sections[type])
    setDrafts((current) => ({ ...current, [type]: saved }))
  }

  const saveSection = async (type, label) => {
    const itemIds = drafts[type] || []
    setSavingType(type)
    const { ok, data } = await apiFetch(`/api/admin/home-content/${type}`, {
      method: 'PUT',
      token,
      body: { itemIds },
    })
    setSavingType('')
    if (!ok) {
      toast.error(data?.message || `Could not save ${label.toLowerCase()}`)
      load()
      return
    }
    const updatedSection = data.section
    setSections((current) => ({
      ...current,
      [type]: updatedSection,
    }))
    setDrafts((current) => ({
      ...current,
      [type]: extractSelectedIds(updatedSection),
    }))
    toast.success(`${label} saved`)
  }

  const normalizedQuery = query.trim().toLowerCase()

  return (
    <AdmShell>
      <AdmMast
        title="Home page management"
        subtitle="Select the listings to feature on the public home page, then click Save below each section"
        actions={
          <button type="button" className="gd-adm-btn is-ghost" onClick={load}>
            <RefreshCw size={14} /> Refresh
          </button>
        }
      />
      <div className="gd-adm-body">
        <div className="gd-home-cms-toolbar">
          <label className="gd-home-cms-search">
            <Search size={14} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search destinations, hotels, guides, activities, or packages…"
            />
          </label>
          <span className="gd-home-cms-hint">
            Click cards to select or unselect, then click <strong>Save</strong> below each section.
          </span>
        </div>

        {loading ? <p className="gd-adm-muted">Loading home sections…</p> : null}
        {!loading ? (
          <div className="gd-home-cms">
            {Object.entries(SECTION_LABELS).map(([type, label]) => {
              const section = sections[type] || { items: [], max: 0 }
              const savedIds = extractSelectedIds(section)
              const draftIds = drafts[type] || savedIds
              const draftSet = new Set(draftIds)
              const selectedCount = draftIds.length
              const isFull = selectedCount >= section.max
              const isDirty = !sameIdSet(savedIds, draftIds)
              const isSaving = savingType === type

              const matchesQuery = (item) => {
                if (!normalizedQuery) return true
                const hay = [
                  item.name,
                  item.title,
                  item.region,
                  item.category,
                  item.destination,
                  item.location,
                ]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase()
                return hay.includes(normalizedQuery)
              }

              const visibleItems = section.items.filter(matchesQuery)

              return (
                <section key={type} className="gd-home-cms-section">
                  <header>
                    <div>
                      <h2>{label}</h2>
                      <p>
                        {selectedCount} of {section.max} selected
                        {isFull ? ' · Full' : ''}
                        {isDirty ? ' · Unsaved changes' : ''}
                      </p>
                    </div>
                    <span className={`gd-home-cms-count${isDirty ? ' is-dirty' : ''}`}>
                      <Home size={13} /> {selectedCount}/{section.max}
                    </span>
                  </header>

                  {visibleItems.length === 0 ? (
                    <p className="gd-home-cms-empty">
                      No matching listings found.
                    </p>
                  ) : (
                    <div className="gd-home-cms-grid">
                      {visibleItems.map((item) => {
                        const id = String(item._id)
                        const isSelected = draftSet.has(id)
                        const isDisabled = isSaving || (!isSelected && isFull)

                        return (
                          <button
                            key={id}
                            type="button"
                            className={`gd-home-cms-card${isSelected ? ' is-selected' : ''}`}
                            aria-pressed={isSelected}
                            disabled={isDisabled}
                            title={
                              !isSelected && isFull
                                ? `Maximum ${section.max} selected — unselect one first`
                                : isSelected
                                  ? 'Click to unselect'
                                  : 'Click to select'
                            }
                            onClick={() => toggleSelect(type, item, section.max)}
                          >
                            <div className="gd-home-cms-image">
                              {item.image ? (
                                <img src={resolveMediaUrl(item.image)} alt="" />
                              ) : (
                                <Home size={20} />
                              )}
                            </div>
                            <div className="gd-home-cms-copy">
                              <strong>{item.name || item.title}</strong>
                              <span>{itemMeta(type, item)}</span>
                            </div>
                            <span
                              className={`gd-home-cms-check${isSelected ? ' is-checked' : ''}`}
                              aria-hidden="true"
                            >
                              {isSelected ? <Check size={14} strokeWidth={2.75} /> : null}
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}

                  <footer className="gd-home-cms-footer">
                    <span className={`gd-home-cms-status${isDirty ? ' is-dirty' : ''}`}>
                      {isDirty
                        ? `Unsaved changes (${selectedCount}/${section.max} selected)`
                        : `Saved (${savedIds.length}/${section.max} on home page)`}
                    </span>
                    <div className="gd-home-cms-actions">
                      {isDirty ? (
                        <button
                          type="button"
                          className="gd-home-cms-reset"
                          disabled={isSaving}
                          onClick={() => resetSection(type)}
                        >
                          <RotateCcw size={13} /> Reset
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="gd-home-cms-save"
                        disabled={!isDirty || isSaving || selectedCount > section.max}
                        onClick={() => saveSection(type, label)}
                      >
                        <Save size={14} />
                        {isSaving ? 'Saving…' : 'Save'}
                      </button>
                    </div>
                  </footer>
                </section>
              )
            })}
          </div>
        ) : null}
      </div>
    </AdmShell>
  )
}
