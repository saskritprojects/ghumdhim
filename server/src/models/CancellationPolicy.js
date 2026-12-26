import mongoose from 'mongoose';

/** Reusable cancellation policy shape (also embedded as policySnapshot on bookings). */
export const cancellationPolicyFields = {
  name: { type: String, default: 'Standard policy' },
  freeCancellationHours: { type: Number, default: 48, min: 0 },
  partialRefundRules: {
    type: [
      {
        hoursBeforeStart: { type: Number, required: true, min: 0 },
        refundPercent: { type: Number, required: true, min: 0, max: 100 },
      },
    ],
    default: [
      { hoursBeforeStart: 24, refundPercent: 50 },
      { hoursBeforeStart: 12, refundPercent: 25 },
    ],
  },
  nonRefundableWithinHours: { type: Number, default: 12, min: 0 },
  notes: { type: String, default: '' },
};

const cancellationPolicySchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    appliesTo: {
      type: String,
      enum: ['hotel', 'guide', 'activity', 'package'],
      required: true,
    },
    ...cancellationPolicyFields,
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

cancellationPolicySchema.index({ owner: 1, appliesTo: 1 });

export function sanitizeCancellationPolicy(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const free = Number(src.freeCancellationHours);
  const close = Number(src.nonRefundableWithinHours);
  const rules = (Array.isArray(src.partialRefundRules) ? src.partialRefundRules : [])
    .map((rule) => ({
      hoursBeforeStart: Number(rule?.hoursBeforeStart),
      refundPercent: Number(rule?.refundPercent),
    }))
    .filter(
      (rule) =>
        Number.isFinite(rule.hoursBeforeStart) &&
        rule.hoursBeforeStart >= 0 &&
        Number.isFinite(rule.refundPercent) &&
        rule.refundPercent >= 0 &&
        rule.refundPercent <= 100
    )
    .sort((a, b) => b.hoursBeforeStart - a.hoursBeforeStart);

  return {
    name: String(src.name || 'Standard policy').trim().slice(0, 80) || 'Standard policy',
    freeCancellationHours: Number.isFinite(free) && free >= 0 ? free : 0,
    partialRefundRules: rules,
    nonRefundableWithinHours: Number.isFinite(close) && close >= 0 ? close : 0,
    notes: String(src.notes || '').trim().slice(0, 500),
  };
}

export function toPolicySnapshot(policy) {
  if (!policy) {
    return {
      name: 'Default policy',
      freeCancellationHours: 48,
      partialRefundRules: [
        { hoursBeforeStart: 24, refundPercent: 50 },
        { hoursBeforeStart: 12, refundPercent: 25 },
      ],
      nonRefundableWithinHours: 12,
      notes: '',
      snapshottedAt: new Date(),
    };
  }
  const raw =
    typeof policy.toObject === 'function' ? policy.toObject() : policy;
  const rules = Array.isArray(raw.partialRefundRules)
    ? raw.partialRefundRules
    : [];
  return {
    name: raw.name || 'Standard policy',
    freeCancellationHours: raw.freeCancellationHours ?? 48,
    partialRefundRules: rules.map((r) => ({
      hoursBeforeStart: r.hoursBeforeStart,
      refundPercent: r.refundPercent,
    })),
    nonRefundableWithinHours: raw.nonRefundableWithinHours ?? 12,
    notes: raw.notes || '',
    snapshottedAt: new Date(),
  };
}

/**
 * Calculate refund based on policy snapshot and hours until start.
 * Returns { refundPercent, refundAmount, reason }.
 */
export function calculateRefund(policySnapshot, totalAmount, hoursUntilStart) {
  const policy = policySnapshot || toPolicySnapshot(null);
  const amount = Number(totalAmount) || 0;
  const hours = Number(hoursUntilStart);

  if (hours >= (policy.freeCancellationHours ?? 48)) {
    return {
      refundPercent: 100,
      refundAmount: amount,
      reason: 'Free cancellation window',
    };
  }

  if (hours < (policy.nonRefundableWithinHours ?? 12)) {
    return {
      refundPercent: 0,
      refundAmount: 0,
      reason: 'Within non-refundable window',
    };
  }

  const rules = [...(policy.partialRefundRules || [])].sort(
    (a, b) => b.hoursBeforeStart - a.hoursBeforeStart
  );
  for (const rule of rules) {
    if (hours >= rule.hoursBeforeStart) {
      const percent = rule.refundPercent;
      return {
        refundPercent: percent,
        refundAmount: Math.round((amount * percent) / 100),
        reason: `Partial refund (${percent}%)`,
      };
    }
  }

  return {
    refundPercent: 0,
    refundAmount: 0,
    reason: 'No matching refund tier',
  };
}

export default mongoose.model('CancellationPolicy', cancellationPolicySchema);
