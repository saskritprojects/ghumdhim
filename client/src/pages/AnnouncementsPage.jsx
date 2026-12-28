import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronRight, Megaphone } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../utils/api'
import { dashboardPathForRole } from '../utils/roles'

function formatWhen(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export default function AnnouncementsPage() {
  const { token, user } = useAuth()
  const { id } = useParams()
  const listPath = `${dashboardPathForRole(user?.role)}/announcements`
  const [items, setItems] = useState([])
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    if (id) {
      const { ok, data } = await apiFetch(`/api/announcements/${id}`, { token })
      if (!ok) {
        setSelected(null)
        setError(data?.message || 'Could not load this announcement')
      } else {
        setSelected(data.announcement)
      }
    } else {
      const { ok, data } = await apiFetch('/api/announcements', { token })
      setItems(ok ? data?.items || [] : [])
      if (!ok) setError(data?.message || 'Could not load announcements')
    }
    setLoading(false)
  }, [token, id])

  useEffect(() => {
    load()
  }, [load])

  const heading = id ? selected?.title || 'Announcement' : 'Announcements'
  const subtitle = id
    ? 'A platform notice from the GhumDhim team.'
    : 'Platform notices from the GhumDhim team, including what each update is about.'

  return (
    <div className="gd-announce-page">
      <main className="gd-announce-main">
        <header
          className={
            ['guide', 'tourist', 'hotel', 'activity'].includes(user?.role)
              ? 'gd-guide-bookings-mast'
              : 'gd-announce-head'
          }
        >
          {id ? (
            <Link to={listPath} className="gd-announce-back">
              <ArrowLeft size={16} />
              All announcements
            </Link>
          ) : null}
          <div
            className={
              ['guide', 'tourist', 'hotel', 'activity'].includes(user?.role)
                ? 'gd-announce-head-row w-full'
                : 'gd-announce-head-row'
            }
          >
            <div>
              <p className="gd-announce-kicker">GhumDhim updates</p>
              <h1>{heading}</h1>
              <p className="gd-announce-lead">{subtitle}</p>
            </div>
            {!id && !loading ? (
              <span className="gd-announce-count">
                {items.length} {items.length === 1 ? 'notice' : 'notices'}
              </span>
            ) : null}
          </div>
        </header>

        {loading ? (
          <p className="gd-announce-state">Loading announcements…</p>
        ) : null}

        {!loading && error ? (
          <div className="gd-announce-state is-error">
            <p>{error}</p>
            {id ? (
              <Link to={listPath} className="gd-announce-action">
                Back to announcements
              </Link>
            ) : null}
          </div>
        ) : null}

        {!loading && !error && id && selected ? (
          <article className="gd-announce-detail">
            <div className="gd-announce-detail-meta">
              <span className="gd-announce-detail-icon">
                <Megaphone size={18} />
              </span>
              <time dateTime={selected.createdAt}>{formatWhen(selected.createdAt)}</time>
            </div>
            <p className="gd-announce-detail-body">{selected.message}</p>
            {selected.link ? (
              <div className="gd-announce-detail-actions">
                {selected.link.startsWith('http') ? (
                  <a
                    href={selected.link}
                    className="gd-announce-action"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open related page
                  </a>
                ) : (
                  <Link to={selected.link} className="gd-announce-action">
                    Open related page
                  </Link>
                )}
              </div>
            ) : null}
          </article>
        ) : null}

        {!loading && !error && !id ? (
          items.length ? (
            <div className="gd-announce-list">
              {items.map((item) => (
                <Link
                  key={item._id}
                  to={`${listPath}/${item._id}`}
                  className="gd-announce-card"
                >
                  <span className="gd-announce-card-icon">
                    <Megaphone size={16} />
                  </span>
                  <span className="gd-announce-card-copy">
                    <strong>{item.title}</strong>
                    <span>{item.message}</span>
                    <time dateTime={item.createdAt}>{formatWhen(item.createdAt)}</time>
                  </span>
                  <ChevronRight className="gd-announce-card-go" size={18} />
                </Link>
              ))}
            </div>
          ) : (
            <div className="gd-announce-state">
              <Megaphone size={22} />
              <p>No announcements yet.</p>
              <span>New GhumDhim notices will appear here when they are sent.</span>
            </div>
          )
        ) : null}
      </main>
    </div>
  )
}
