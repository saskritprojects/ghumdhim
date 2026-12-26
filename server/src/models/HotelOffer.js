import mongoose from 'mongoose';

export const OFFER_STATUSES = [
  'pending_admin_review',
  'admin_approved',
  'awaiting_hotel_acceptance',
  'active',
  'declined',
  'payment_failed',
  'expired',
  'cancelled',
];

/** Statuses that block a second offer for the same room. */
export const OFFER_BLOCKING_STATUSES = [
  'pending_admin_review',
  'admin_approved',
  'awaiting_hotel_acceptance',
  'active',
];

export const OFFER_TERMINAL_STATUSES = [
  'declined',
  'payment_failed',
  'expired',
  'cancelled',
];

const historySchema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actorRole: { type: String, default: '' },
    fromStatus: { type: String, default: '' },
    toStatus: { type: String, required: true },
    note: { type: String, default: '' },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const hotelOfferSchema = new mongoose.Schema(
  {
    hotel: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hotel',
      required: true,
      index: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    roomId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    roomName: { type: String, default: '' },
    roomType: { type: String, default: '' },
    /** Immutable snapshot of the room price when the offer was requested. */
    originalPrice: { type: Number, required: true, min: 0 },
    requestedPercent: { type: Number, required: true, min: 1, max: 95 },
    requestedPrice: { type: Number, required: true, min: 0 },
    /** Admin-confirmed terms (set on approval). */
    approvedPercent: { type: Number, default: null, min: 1, max: 95 },
    approvedPrice: { type: Number, default: null, min: 0 },
    /** Fixed NPR administration fee set by admin. */
    adminFee: { type: Number, default: 0, min: 0 },
    offerTill: { type: Date, default: null, index: true },
    status: {
      type: String,
      enum: OFFER_STATUSES,
      default: 'pending_admin_review',
      index: true,
    },
    adminNote: { type: String, default: '' },
    hotelNote: { type: String, default: '' },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: { type: Date, default: null },
    acceptedAt: { type: Date, default: null },
    activatedAt: { type: Date, default: null },
    declinedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    cancelledByRole: { type: String, default: '' },
    expiredAt: { type: Date, default: null },
    paymentAttempt: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PaymentAttempt',
      default: null,
    },
    paidFeeAmount: { type: Number, default: 0 },
    paidFeeAt: { type: Date, default: null },
    revision: { type: Number, default: 1, min: 1 },
    history: { type: [historySchema], default: [] },
  },
  { timestamps: true }
);

hotelOfferSchema.index({ hotel: 1, roomId: 1, status: 1 });
hotelOfferSchema.index({ status: 1, offerTill: 1 });
hotelOfferSchema.index({ owner: 1, createdAt: -1 });

export default mongoose.model('HotelOffer', hotelOfferSchema);
