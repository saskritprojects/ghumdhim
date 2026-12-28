import mongoose from 'mongoose';

const rescheduleSchema = new mongoose.Schema(
  {
    requestedAt: { type: Date, default: null },
    newCheckIn: { type: Date, default: null },
    newCheckOut: { type: Date, default: null },
    newStartDate: { type: Date, default: null },
    newEndDate: { type: Date, default: null },
    newDate: { type: Date, default: null },
    newTimeSlot: { type: String, default: '' },
    status: {
      type: String,
      enum: ['none', 'pending', 'approved', 'rejected'],
      default: 'none',
    },
    reason: { type: String, default: '' },
  },
  { _id: false }
);

const bookingSchema = new mongoose.Schema(
  {
    tourist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    provider: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    type: {
      type: String,
      enum: ['hotel', 'guide', 'activity', 'package'],
      required: true,
      index: true,
    },
    status: {
      type: String,
      required: true,
      default: 'pending',
      index: true,
    },
    hotel: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', default: null },
    roomId: { type: mongoose.Schema.Types.ObjectId, default: null },
    roomName: { type: String, default: '' },
    checkIn: { type: Date, default: null },
    checkOut: { type: Date, default: null },
    guests: { type: Number, default: 1 },
    guide: { type: mongoose.Schema.Types.ObjectId, ref: 'Guide', default: null },
    startDate: { type: Date, default: null },
    endDate: { type: Date, default: null },
    meetingPoint: { type: String, default: '' },
    activity: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Activity',
      default: null,
    },
    date: { type: Date, default: null },
    timeSlot: { type: String, default: '' },
    participants: { type: Number, default: 1 },
    package: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Package',
      default: null,
    },
    travellers: { type: Number, default: 1 },
    totalAmount: { type: Number, required: true, min: 0 },
    /** Frozen hotel room pricing at booking create / approved reschedule. */
    priceSnapshot: {
      type: new mongoose.Schema(
        {
          originalNightly: { type: Number, default: 0 },
          chargedNightly: { type: Number, default: 0 },
          discountPercentage: { type: Number, default: 0 },
          offerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'HotelOffer',
            default: null,
          },
          offerTill: { type: Date, default: null },
          nights: { type: Number, default: 1 },
          quotedAt: { type: Date, default: null },
          totalOriginal: { type: Number, default: 0 },
          totalCharged: { type: Number, default: 0 },
          savings: { type: Number, default: 0 },
        },
        { _id: false }
      ),
      default: null,
    },
    currency: { type: String, default: 'NPR' },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'initiated', 'paid', 'failed', 'refunded'],
      default: 'unpaid',
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: ['', 'khalti'],
      default: '',
    },
    paidAmount: { type: Number, default: 0 },
    paidAt: { type: Date, default: null },
    paymentAttempt: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PaymentAttempt',
      default: null,
    },
    policySnapshot: { type: mongoose.Schema.Types.Mixed, default: null },
    refundAmount: { type: Number, default: 0 },
    refundStatus: {
      type: String,
      enum: ['none', 'pending', 'processed', 'not_applicable'],
      default: 'none',
    },
    refundedAt: { type: Date, default: null },
    invoiceNumber: { type: String, default: '' },
    legacyInvoiceNumber: { type: String, default: '', trim: true },
    rescheduleRequest: { type: rescheduleSchema, default: () => ({}) },
    notes: { type: String, default: '' },
    confirmedAt: { type: Date, default: null },
    paymentDeadline: { type: Date, default: null, index: true },
    paymentExpiredAt: { type: Date, default: null },
    cancellationReason: { type: String, default: '' },
    destinationLabel: { type: String, default: '' },
    title: { type: String, default: '' },
    reminderSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

bookingSchema.index({ tourist: 1, createdAt: -1 });
bookingSchema.index({ provider: 1, status: 1 });

export const PAYMENT_WINDOW_MS = 30 * 60 * 1000;

bookingSchema.pre('save', async function () {
  if (this.isNew) {
    if (Number(this.totalAmount) > 0 && !this.paymentDeadline) {
      this.paymentDeadline = new Date(Date.now() + PAYMENT_WINDOW_MS);
    }
    return;
  }
  if (!this.paymentDeadline) return;

  const current = await this.constructor
    .findById(this._id)
    .select('status paymentExpiredAt paymentStatus')
    .lean();
  if (!current) return;

  if (current.paymentExpiredAt) {
    if (this.isModified('status') && this.status !== 'cancelled') {
      const error = new Error(
        'This booking was cancelled because payment was not received within 30 minutes.'
      );
      error.status = 409;
      throw error;
    }
    if (
      this.isModified('paymentStatus') &&
      !['paid', 'refunded'].includes(this.paymentStatus)
    ) {
      this.unmarkModified('paymentStatus');
    }
  }
});

export default mongoose.model('Booking', bookingSchema);
