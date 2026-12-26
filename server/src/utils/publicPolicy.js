const DEFAULT_RULES = JSON.stringify([
  { hoursBeforeStart: 24, refundPercent: 50 },
  { hoursBeforeStart: 12, refundPercent: 25 },
]);

/** Hide schema-default cancellation numbers that no provider actually saved. */
export function publicCancellationPolicy(policy) {
  if (!policy) return null;
  const raw = typeof policy.toObject === 'function' ? policy.toObject() : policy;
  const rules = Array.isArray(raw.partialRefundRules)
    ? raw.partialRefundRules.map((rule) => ({
        hoursBeforeStart: Number(rule.hoursBeforeStart),
        refundPercent: Number(rule.refundPercent),
      }))
    : [];
  const looksDefault =
    (!raw.name || raw.name === 'Standard policy' || raw.name === 'Default policy') &&
    Number(raw.freeCancellationHours ?? 48) === 48 &&
    Number(raw.nonRefundableWithinHours ?? 12) === 12 &&
    !String(raw.notes || '').trim() &&
    (rules.length === 0 || JSON.stringify(rules) === DEFAULT_RULES);

  if (looksDefault) return null;
  return {
    name: raw.name || '',
    freeCancellationHours: raw.freeCancellationHours ?? null,
    partialRefundRules: rules,
    nonRefundableWithinHours: raw.nonRefundableWithinHours ?? null,
    notes: raw.notes || '',
  };
}
