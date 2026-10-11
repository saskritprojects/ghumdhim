import { useCallback, useEffect, useState } from 'react'
import { Home, RefreshCw } from 'lucide-react'
import {
  AdmMast,
  AdmShell,
} from '../../components/admin/AdminPrimitives'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { apiFetch } from '../../utils/api'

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

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/admin/home-content', { token })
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
        {loading ? <p className="gd-adm-muted">Loading home sections…</p> : null}
        {!loading ? (
          <div className="gd-home-cms">
            {Object.entries(SECTION_LABELS).map(([type, label]) => {
              const section = sections[type] || { items: [], max: 0 }
              const selectedCount = section.items.filter((item) => item.selected).length
              return (
                <section key={type} className="gd-home-cms-section">
                  <header>
                    <div>
                      <h2>{label}</h2>
                      <p>
                        {selectedCount} of {section.max} selected
                      </p>
                    </div>
                    <span className="gd-home-cms-count">
                      <Home size={13} /> {selectedCount}/{section.max}
                    </span>
                  </header>
                  <div className="gd-home-cms-grid">
                    {section.items.map((item) => {
                      const key = `${type}:${item._id}`
                      return (
                        <article
                          key={item._id}
                          className={item.selected ? 'is-selected' : ''}
                        >
                          <div className="gd-home-cms-image">
                            {item.image ? <img src={item.image} alt="" /> : <Home size={22} />}
                          </div>
                          <div className="gd-home-cms-copy">
                            <strong>{item.name || item.title}</strong>
                            <span>{itemMeta(type, item)}</span>
                          </div>
                          <button
                            type="button"
                            disabled={busy === key}
                            onClick={() => toggle(type, item)}
                          >
                            {busy === key
                              ? 'Saving…'
                              : item.selected
                                ? 'Featured'
                                : 'Add'}
                          </button>
                        </article>
                      )
                    })}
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
