export default function CancellationPolicyEditor({
  value,
  onChange,
  prefix = 'gd-htl-profile-policy',
}) {
  const policy = value || {
    name: '',
    freeCancellationHours: '',
    nonRefundableWithinHours: '',
    notes: '',
    partialRefundRules: [{ hoursBeforeStart: '', refundPercent: '' }],
  }

  const setField = (key) => (e) =>
    onChange({ ...policy, [key]: e.target.value })

  const setRule = (index, key) => (e) => {
    const next = policy.partialRefundRules.map((rule, i) =>
      i === index ? { ...rule, [key]: e.target.value } : rule
    )
    onChange({ ...policy, partialRefundRules: next })
  }

  const addRule = () =>
    onChange({
      ...policy,
      partialRefundRules: [
        ...policy.partialRefundRules,
        { hoursBeforeStart: '', refundPercent: '' },
      ],
    })

  const removeRule = (index) => {
    const next = policy.partialRefundRules.filter((_, i) => i !== index)
    onChange({
      ...policy,
      partialRefundRules: next.length
        ? next
        : [{ hoursBeforeStart: '', refundPercent: '' }],
    })
  }

  const previewRules = (policy.partialRefundRules || []).filter(
    (rule) => rule.hoursBeforeStart !== '' && rule.refundPercent !== ''
  )

  return (
    <div className={prefix}>
      <div className={`${prefix}-grid`}>
        <label className={`${prefix}-field`}>
          Policy name
          <input
            className={`${prefix}-input`}
            value={policy.name}
            onChange={setField('name')}
            placeholder="Standard policy"
          />
        </label>
        <label className={`${prefix}-field`}>
          Free cancellation hours
          <input
            className={`${prefix}-input`}
            type="number"
            min="0"
            value={policy.freeCancellationHours}
            onChange={setField('freeCancellationHours')}
            placeholder="Hours before check-in"
          />
        </label>
        <label className={`${prefix}-field`}>
          Non-refundable within hours
          <input
            className={`${prefix}-input`}
            type="number"
            min="0"
            value={policy.nonRefundableWithinHours}
            onChange={setField('nonRefundableWithinHours')}
            placeholder="Final hours before start"
          />
        </label>
      </div>

      <div className={`${prefix}-window`}>
        <div className={`${prefix}-window-head`}>
          <div>
            <h3>Partial refund window</h3>
            <p>
              Set how many hours before start a guest still gets a partial
              refund, and the percent returned.
            </p>
          </div>
          <button type="button" className="gd-ops-btn is-ghost" onClick={addRule}>
            Add window
          </button>
        </div>

        <div className={`${prefix}-rules`}>
          {policy.partialRefundRules.map((rule, index) => (
            <div className={`${prefix}-rule`} key={index}>
              <label className={`${prefix}-field`}>
                Hours before start
                <input
                  className={`${prefix}-input`}
                  type="number"
                  min="0"
                  value={rule.hoursBeforeStart}
                  onChange={setRule(index, 'hoursBeforeStart')}
                />
              </label>
              <label className={`${prefix}-field`}>
                Refund percent
                <input
                  className={`${prefix}-input`}
                  type="number"
                  min="0"
                  max="100"
                  value={rule.refundPercent}
                  onChange={setRule(index, 'refundPercent')}
                />
              </label>
              <button
                type="button"
                className="gd-ops-btn is-ghost"
                onClick={() => removeRule(index)}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </div>

      <label className={`${prefix}-field`}>
        Guest-facing notes
        <textarea
          className={`${prefix}-textarea`}
          rows={3}
          value={policy.notes}
          onChange={setField('notes')}
          placeholder="Optional clarification shown with the policy"
        />
      </label>

      <div className={`${prefix}-preview`}>
        <h3>Guest preview</h3>
        <ul>
          {policy.freeCancellationHours !== '' ? (
            <li>
              Free cancellation up to {policy.freeCancellationHours} hours
              before start
            </li>
          ) : null}
          {previewRules.map((rule, index) => (
            <li key={index}>
              {rule.refundPercent}% refund if cancelled at least{' '}
              {rule.hoursBeforeStart} hours before start
            </li>
          ))}
          {policy.nonRefundableWithinHours !== '' ? (
            <li>
              Non-refundable within {policy.nonRefundableWithinHours} hours of
              start
            </li>
          ) : null}
          {policy.notes ? <li>{policy.notes}</li> : null}
        </ul>
      </div>
    </div>
  )
}
