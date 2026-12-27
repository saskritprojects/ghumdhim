import { useEffect } from 'react'
import ConfirmDialog from '../ui/ConfirmDialog'

export function AdmShell({ children, className = '' }) {
  return <div className={`gd-adm ${className}`.trim()}>{children}</div>
}

export function AdmMast({ title, subtitle, actions }) {
  return (
    <header className="gd-adm-mast">
      <div>
        <h1>{title}</h1>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
      {actions ? <div className="gd-adm-mast-actions">{actions}</div> : null}
    </header>
  )
}

export function AdmFilters({ children }) {
  return <div className="gd-adm-filters">{children}</div>
}

export function AdmTable({ columns = [], rows = [], empty, loading, onRowClick }) {
  if (loading) {
    return <p className="gd-adm-muted">Loading…</p>
  }
  if (!rows.length) {
    return (
      <div className="gd-adm-empty">
        {empty || 'Nothing here yet.'}
      </div>
    )
  }
  return (
    <div className="gd-adm-table-wrap">
      <table className="gd-adm-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} style={col.width ? { width: col.width } : undefined}>
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={`${row.type || 'row'}-${row.id || row._id}`}
              className={onRowClick ? 'is-clickable' : ''}
              onClick={() => onRowClick?.(row)}
            >
              {columns.map((col) => (
                <td key={col.key} onClick={col.stopRowClick ? (e) => e.stopPropagation() : undefined}>
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function AdmPager({ page = 1, pages = 1, total = 0, onChange }) {
  if (pages <= 1) {
    return total > 0 ? (
      <p className="gd-adm-pager-meta">{total} total</p>
    ) : null
  }
  return (
    <div className="gd-adm-pager">
      <span>
        Page {page} of {pages} · {total} total
      </span>
      <div>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange?.(page - 1)}
        >
          Prev
        </button>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onChange?.(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  )
}

export function AdmDrawer({ open, title, onClose, children, footer, wide }) {
  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="gd-adm-drawer-backdrop" onMouseDown={(e) => {
      if (e.target === e.currentTarget) onClose?.()
    }}>
      <aside className={`gd-adm-drawer${wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true">
        <header>
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" title="Close (Esc)">
            ×
          </button>
        </header>
        <div className="gd-adm-drawer-body">{children}</div>
        {footer ? <footer className="gd-adm-drawer-foot">{footer}</footer> : null}
      </aside>
    </div>
  )
}

export function AdmBadge({ children, tone = 'neutral' }) {
  return <span className={`gd-adm-badge is-${tone}`}>{children}</span>
}

export function AdmStat({ label, value, hint }) {
  return (
    <div className="gd-adm-stat">
      <span>{label}</span>
      <strong>{value}</strong>
      {hint ? <em>{hint}</em> : null}
    </div>
  )
}

export function AdmConfirm(props) {
  return <ConfirmDialog {...props} />
}

export function formatWhen(value) {
  if (!value) return '—'
  try {
    const locale =
      typeof localStorage !== 'undefined' && localStorage.getItem('ghumdhim_lang') === 'ne'
        ? 'ne-NP'
        : undefined
    return new Date(value).toLocaleString(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  } catch {
    return String(value)
  }
}

export function toneForStatus(status) {
  const s = String(status || '').toLowerCase()
  if (['verified', 'approved', 'confirmed', 'completed', 'resolved', 'replied', 'active'].includes(s)) {
    return 'good'
  }
  if (['pending', 'open', 'new', 'in_progress', 'requested'].includes(s)) {
    return 'warn'
  }
  if (['rejected', 'suspended', 'cancelled', 'dismissed', 'closed', 'inactive'].includes(s)) {
    return 'bad'
  }
  return 'neutral'
}
