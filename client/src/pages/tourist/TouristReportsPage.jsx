import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Flag, RefreshCw } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../utils/api'
import TicketAttachmentList from '../../components/support/TicketAttachmentList'
import './touristReports.css'

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'reviewed', label: 'Reviewed' },
  { id: 'resolved', label: 'Resolved' },
  { id: 'dismissed', label: 'Dismissed' },
]

function formatWhen(value) {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function TouristReportsPage() {
  const { token } = useAuth()
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState('all')

  const load = useCallback(async () => {
    setLoading(true)
    const { ok, data } = await apiFetch('/api/reports/mine', { token })
    setItems(ok ? data?.items || [] : [])
    setLoading(false)
  }, [token])

  useEffect(() => {
    load()
    const refresh = () => load()
    window.addEventListener('gd:notifications-updated', refresh)
    window.addEventListener('gd:sidebar-updated', refresh)
    return () => {
      window.removeEventListener('gd:notifications-updated', refresh)
      window.removeEventListener('gd:sidebar-updated', refresh)
    }
  }, [load])

  const counts = useMemo(() => {
    const map = { all: items.length, open: 0, reviewed: 0, resolved: 0, dismissed: 0 }
    for (const item of items) {
      if (map[item.status] !== undefined) map[item.status] += 1
    }
    return map
  }, [items])

  const visible = useMemo(
    () => (tab === 'all' ? items : items.filter((item) => item.status === tab)),
    [items, tab]
  )

  return (
    <div className="gd-trpt">
      <header className="gd-guide-bookings-mast">
        <div>
          <span className="gd-guide-bookings-kicker">Safety & feedback</span>
          <h1>My Reports</h1>
          <p>Track reports you submitted against hotels, guides, and activities.</p>
        </div>
        <div className="gd-guide-bookings-mast-actions">
          <button type="button" className="gd-trpt-refresh" onClick={load}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>
        </div>
      </header>

      <div className="gd-trpt-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`gd-trpt-tab${tab === t.id ? ' is-on' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
            <b>{counts[t.id] || 0}</b>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="gd-trpt-empty">
          <p>Loading your reports…</p>
        </div>
      ) : visible.length === 0 ? (
        <div className="gd-trpt-empty">
          <Flag className="h-6 w-6" />
          <h2>{tab === 'all' ? 'No reports submitted yet' : `No ${tab} reports`}</h2>
          <p>
            If something looks inaccurate or unsafe on any hotel, guide, or activity
            page, click the flag icon near Share to report it to our admin team.
          </p>
        </div>
      ) : (
        <ul className="gd-trpt-list">
          {visible.map((report) => {
            const targetName =
              report.target?.name || `${report.targetType} listing`
            return (
              <li key={report._id} className="gd-trpt-card">
                <div className="gd-trpt-card-top">
                  <div className="gd-trpt-target">
                    {report.target?.image ? (
                      <img
                        src={report.target.image}
                        alt=""
                        className="gd-trpt-thumb"
                      />
                    ) : (
                      <span className="gd-trpt-thumb gd-trpt-thumb-fallback">
                        <Flag className="h-4 w-4" />
                      </span>
                    )}
                    <div>
                      <div className="gd-trpt-badges">
                        <span className="gd-trpt-type">{report.targetType}</span>
                        <span className={`gd-trpt-status is-${report.status}`}>
                          {report.status}
                        </span>
                      </div>
                      <h2 className="gd-trpt-reason">{report.reason}</h2>
                      {report.target?.href ? (
                        <Link to={report.target.href} className="gd-trpt-link">
                          {targetName}
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      ) : (
                        <span className="gd-trpt-date">{targetName}</span>
                      )}
                    </div>
                  </div>
                  <span className="gd-trpt-date">
                    Filed {formatWhen(report.createdAt)}
                  </span>
                </div>

                {report.details ? (
                  <p className="gd-trpt-details">{report.details}</p>
                ) : null}

                {report.images?.length ? (
                  <TicketAttachmentList items={report.images} />
                ) : null}

                {report.resolutionNotes ? (
                  <div className="gd-trpt-note">
                    <strong>Admin note</strong>
                    {report.resolutionNotes}
                    {report.reviewedAt ? (
                      <div className="gd-trpt-date" style={{ marginTop: 4 }}>
                        Updated {formatWhen(report.reviewedAt)}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
