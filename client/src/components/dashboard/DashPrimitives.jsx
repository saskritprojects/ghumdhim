import { Link } from 'react-router-dom'

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-gd-5 flex flex-wrap items-start justify-between gap-gd-3">
      <div>
        <h1 className="gd-h3 text-ink">{title}</h1>
        {subtitle ? (
          <p className="gd-body-sm mt-1 text-muted">{subtitle}</p>
        ) : null}
      </div>
      {action}
    </div>
  )
}

export function StatCard({ label, value, icon: Icon, to, hint }) {
  const content = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="gd-caption font-semibold uppercase tracking-wider text-muted">
          {label}
        </p>
        {Icon ? (
          <span className="flex h-9 w-9 items-center justify-center rounded-gd-lg bg-brand-soft text-brand">
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>
      <p className="mt-gd-3 text-2xl font-bold text-ink">{value}</p>
      {hint ? <p className="gd-caption mt-1 text-muted">{hint}</p> : null}
    </>
  )

  const className =
    'rounded-gd-xl border border-line bg-panel p-gd-4 shadow-gd-card transition hover:border-brand/40'

  if (to) {
    return (
      <Link to={to} className={className}>
        {content}
      </Link>
    )
  }
  return <div className={className}>{content}</div>
}

export function EmptyState({ title = 'Nothing here yet', message }) {
  return (
    <div className="rounded-gd-xl border border-dashed border-line bg-panel px-gd-6 py-gd-10 text-center">
      <p className="gd-h4 text-ink">{title}</p>
      {message ? (
        <p className="gd-body-sm mt-2 text-muted">{message}</p>
      ) : null}
    </div>
  )
}

export function Panel({ children, className = '' }) {
  return (
    <div
      className={`rounded-gd-xl border border-line bg-panel p-gd-4 sm:p-gd-5 ${className}`}
    >
      {children}
    </div>
  )
}

export function StatusBadge({ status }) {
  const s = String(status || 'pending').toLowerCase()
  const styles = {
    pending: 'bg-yellow-soft text-pin border-line',
    draft: 'bg-surface text-muted border-line',
    upcoming: 'bg-blue-soft text-logo-blue border-line',
    active: 'bg-success-soft text-brand-dark border-line',
    confirmed: 'bg-brand-soft text-brand-dark border-brand/30',
    accepted: 'bg-brand-soft text-brand-dark border-brand/30',
    rejected: 'bg-danger-soft text-red-600 border-line',
    cancelled: 'bg-danger-soft text-red-600 border-line',
    completed: 'bg-surface text-muted border-line',
    checked_in: 'bg-blue-soft text-logo-blue border-line',
    checked_out: 'bg-surface text-muted border-line',
    approved: 'bg-brand-soft text-brand-dark border-brand/30',
    open: 'bg-blue-soft text-logo-blue border-line',
    in_progress: 'bg-yellow-soft text-pin border-line',
    resolved: 'bg-success-soft text-brand-dark border-line',
    closed: 'bg-surface text-muted border-line',
  }
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold capitalize ${
        styles[s] || styles.pending
      }`}
    >
      {s.replace(/_/g, ' ')}
    </span>
  )
}
