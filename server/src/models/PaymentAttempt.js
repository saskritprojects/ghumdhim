import mongoose from 'mongoose';

const paymentAttemptSchema = new mongoose.Schema(
  {
    purpose: {
      type: String,
      enum: ['booking', 'offer_admin_fee'],
      default: 'booking',
      index: true,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
      index: true,
    },
    tourist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    /** Hotel owner paying an offer administration fee. */
    payer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    hotel: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hotel',
      default: null,
      index: true,
    },
    offer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'HotelOffer',
      default: null,
      index: true,
    },
    /** Merchant-side unique purchase order id sent to Khalti. */
    transactionUuid: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    /** Amount sent to Khalti in rupees. */
    amount: { type: Number, required: true, min: 0 },
    /** Full booking total this attempt belongs to (booking purpose only). */
    bookingAmount: { type: Number, default: 0, min: 0 },
    currency: { type: String, default: 'NPR' },
    flow: { type: String, enum: ['khalti'], required: true },
    /** Khalti payment session id. */
    pidx: { type: String, default: '', index: true },
    /** Hosted checkout URL for redirect-based gateways. */
    paymentUrl: { type: String, default: '' },
    expiresAt: { type: Date, default: null },
    productCode: { type: String, required: true },
    status: {
      type: String,
      enum: [
        'initiated',
        'booked',
        'pending',
        'paid',
        'failed',
        'canceled',
        'expired',
      ],
      default: 'initiated',
      index: true,
    },
    /** Khalti transaction id after completion. */
    referenceCode: { type: String, default: '' },
    gatewayStatus: { type: String, default: '' },
    rawResponse: { type: mongoose.Schema.Types.Mixed, default: null },
    initiatedAt: { type: Date, default: Date.now },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

paymentAttemptSchema.index({ booking: 1, status: 1 });
paymentAttemptSchema.index({ offer: 1, status: 1 });
paymentAttemptSchema.index({ purpose: 1, payer: 1, createdAt: -1 });

export default mongoose.model('PaymentAttempt', paymentAttemptSchema);
