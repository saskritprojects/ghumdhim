export function emptyPolicyForm() {
  return {
    name: '',
    freeCancellationHours: '',
    nonRefundableWithinHours: '',
    notes: '',
    partialRefundRules: [{ hoursBeforeStart: '', refundPercent: '' }],
  }
}

export function policyToForm(policy) {
  const p = policy && typeof policy === 'object' ? policy : {}
  const rules = Array.isArray(p.partialRefundRules)
    ? p.partialRefundRules.map((rule) => ({
        hoursBeforeStart: rule.hoursBeforeStart ?? '',
        refundPercent: rule.refundPercent ?? '',
      }))
    : []

  return {
    name: p.name || '',
    freeCancellationHours: p.freeCancellationHours ?? '',
    nonRefundableWithinHours: p.nonRefundableWithinHours ?? '',
    notes: p.notes || '',
    partialRefundRules: rules.length
      ? rules
      : [{ hoursBeforeStart: '', refundPercent: '' }],
  }
}

export function formToPolicy(form) {
  const rules = (form.partialRefundRules || [])
    .map((rule) => ({
      hoursBeforeStart: Number(rule.hoursBeforeStart),
      refundPercent: Number(rule.refundPercent),
    }))
    .filter(
      (rule) =>
        Number.isFinite(rule.hoursBeforeStart) &&
        Number.isFinite(rule.refundPercent)
    )

  return {
    name: String(form.name || '').trim() || 'Standard policy',
    freeCancellationHours: Number(form.freeCancellationHours),
    nonRefundableWithinHours: Number(form.nonRefundableWithinHours),
    notes: String(form.notes || '').trim(),
    partialRefundRules: rules,
  }
}

export function validatePolicyForm(form) {
  const free = Number(form.freeCancellationHours)
  const close = Number(form.nonRefundableWithinHours)

  if (!Number.isFinite(free) || free < 0) {
    return 'Enter free cancellation hours'
  }
  if (!Number.isFinite(close) || close < 0) {
    return 'Enter the non-refundable hours window'
  }
  if (close > free) {
    return 'Non-refundable hours cannot be greater than free cancellation hours'
  }

  const rules = form.partialRefundRules || []
  if (!rules.length) {
    return 'Add at least one partial refund window'
  }

  for (const rule of rules) {
    const hours = Number(rule.hoursBeforeStart)
    const percent = Number(rule.refundPercent)
    if (!Number.isFinite(hours) || hours < 0) {
      return 'Each partial refund window needs hours before start'
    }
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
      return 'Partial refund percent must be between 0 and 100'
    }
    if (hours > free) {
      return 'Partial refund hours must sit inside the free cancellation window'
    }
    if (hours < close) {
      return 'Partial refund hours cannot be inside the non-refundable window'
    }
  }

  return ''
}
