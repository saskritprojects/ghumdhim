/** Renders a cancellation policy object from hotel/guide/activity detail APIs */
export default function PolicyDisplay({ policy, title = 'Cancellation policy' }) {
  if (!policy || (typeof policy === 'object' && !Object.keys(policy).length)) {
    return (
      <div className="rounded-gd-lg border border-line bg-surface/60 p-gd-4">
        <h3 className="gd-h4 text-ink">{title}</h3>
        <p className="gd-caption mt-2 text-muted">
          Standard cancellation rules apply. Contact the provider for details.
        </p>
      </div>
    )
  }

  const p = typeof policy === 'string' ? { notes: policy } : policy
  const free = p.freeCancellationHours ?? p.freeHours
  const nonRefund = p.nonRefundableWithinHours ?? p.nonRefundHours
  const rules = p.partialRefundRules || []

  return (
    <div className="rounded-gd-lg border border-line bg-surface/60 p-gd-4">
      <h3 className="gd-h4 text-ink">{title}</h3>
      {p.name ? (
        <p className="gd-body-sm mt-1 font-semibold text-ink">{p.name}</p>
      ) : null}
      <ul className="mt-gd-3 space-y-1.5 gd-body-sm text-muted">
        {free != null ? (
          <li>Free cancellation up to {free} hours before start</li>
        ) : null}
        {nonRefund != null ? (
          <li>Non-refundable within {nonRefund} hours of start</li>
        ) : null}
        {rules.map((r, i) => (
          <li key={i}>
            {r.hoursBefore != null ? `${r.hoursBefore}h before` : 'Partial'}:{' '}
            {r.refundPercent ?? r.percent ?? 0}% refund
          </li>
        ))}
        {p.notes ? <li>{p.notes}</li> : null}
      </ul>
    </div>
  )
}
