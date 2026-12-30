import { useCallback, useEffect, useState } from 'react'
import { Home, RefreshCw, Search } from 'lucide-react'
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

export default function AdminHomeContentPage() {
  const { token } = useAuth()
  const toast = useToast()
  const [sections, setSections] = useState({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState('')
  const [query, setQuery] = useState('')

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    const { ok, data } = await apiFetch('/api/admin/home-content', {
      token,
      cache: 'no-store',
    })
    if (ok) setSections(data.sections || {})
    else toast.error(data?.message || 'Could not load home content')
    setLoading(false)
  }, [token, toast])

  useEffect(() => {
    load()
  }, [load])

  const toggle = async (type, item) => {
    const key = `${type}:${item._id}`
    setBusy(key)
    const { ok, data } = await apiFetch(
      `/api/admin/home-content/${type}/${item._id}`,
      {
        method: 'PATCH',
        token,
        body: { selected: !item.selected },
      }
    )
    setBusy('')
    if (!ok) {
      toast.error(data?.message || 'Could not update home page')
      load()
      return
    }
    setSections((current) => ({
      ...current,
      [type]: {
        ...current[type],
        items: current[type].items.map((entry) =>
          entry._id === item._id ? { ...entry, ...data.item } : entry
        ),
      },
    }))
    toast.success(item.selected ? 'Removed from home page' : 'Added to home page')
  }

  const normalizedQuery = query.trim().toLowerCase()

  return (
    <AdmShell>
      <AdmMast
        title="Home page management"
        subtitle="Choose the live listings promoted on the public home page"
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
            When a section is full, click <strong>Remove</strong> on a featured item before adding another.
          </span>
        </div>

        {loading ? <p className="gd-adm-muted">Loading home sections…</p> : null}
        {!loading ? (
          <div className="gd-home-cms">
            {Object.entries(SECTION_LABELS).map(([type, label]) => {
              const section = sections[type] || { items: [], max: 0 }
              const selectedItems = section.items.filter((item) => item.selected)
              const selectedCount = selectedItems.length
              const isFull = selectedCount >= section.max
              const overCount = Math.max(0, selectedCount - section.max)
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
              const visibleSelected = selectedItems.filter(matchesQuery)
              const visibleAvailable = section.items
                .filter((item) => !item.selected)
                .filter(matchesQuery)

              return (
                <section key={type} className="gd-home-cms-section">
                  <header>
                    <div>
                      <h2>{label}</h2>
                      <p>
                        {selectedCount} of {section.max} selected
                        {overCount > 0
                          ? ` · Over limit — remove ${overCount}`
                          : isFull
                            ? ' · Full'
                            : ''}
                      </p>
                    </div>
                    <span className="gd-home-cms-count">
                      <Home size={13} /> {selectedCount}/{section.max}
                    </span>
                  </header>

                  <div className="gd-home-cms-group">
                    <p className="gd-home-cms-subhead">
                      Currently on home page ({selectedCount})
                    </p>
                    {visibleSelected.length === 0 ? (
                      <p className="gd-home-cms-empty">
                        {selectedCount === 0
                          ? 'No items featured yet.'
                          : 'No featured items match your search.'}
                      </p>
                    ) : (
                      <div className="gd-home-cms-grid">
                        {visibleSelected.map((item) => {
                          const key = `${type}:${item._id}`
                          return (
                            <article key={item._id} className="is-selected">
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
                              <button
                                type="button"
                                className="is-remove"
                                disabled={busy === key}
                                onClick={() => toggle(type, item)}
                              >
                                {busy === key ? 'Saving…' : 'Remove'}
                              </button>
                            </article>
                          )
                        })}
                      </div>
                    )}
                  </div>

                  <div className="gd-home-cms-group">
                    <p className="gd-home-cms-subhead">
                      Available to add ({visibleAvailable.length})
                    </p>
                    {visibleAvailable.length === 0 ? (
                      <p className="gd-home-cms-empty">
                        No matching listings available to add.
                      </p>
                    ) : (
                      <div className="gd-home-cms-grid">
                        {visibleAvailable.map((item) => {
                          const key = `${type}:${item._id}`
                          return (
                            <article key={item._id}>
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
                              <button
                                type="button"
                                disabled={busy === key || isFull}
                                title={
                                  isFull
                                    ? `Maximum ${section.max} items selected — remove one first`
                                    : 'Add to home page'
                                }
                                onClick={() => toggle(type, item)}
                              >
                                {busy === key ? 'Saving…' : isFull ? 'Full' : 'Add'}
                              </button>
                            </article>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </section>
              )
            })}
          </div>
        ) : null}
      </div>
    </AdmShell>
  )
}
