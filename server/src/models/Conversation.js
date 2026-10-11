import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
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
      required: true,
      index: true,
    },
    providerRole: {
      type: String,
      enum: ['hotel', 'guide', 'activity'],
      required: true,
    },
    hotel: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hotel',
      default: null,
    },
    guide: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Guide',
      default: null,
    },
    activity: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Activity',
      default: null,
    },
    package: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Package',
      default: null,
    },
    lastMessageAt: { type: Date, default: null },
    touristUnread: { type: Number, default: 0, min: 0 },
    providerUnread: { type: Number, default: 0, min: 0 },
    touristDigestSentAt: { type: Date, default: null },
    providerDigestSentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

conversationSchema.index(
  { tourist: 1, provider: 1, hotel: 1, guide: 1, activity: 1, package: 1 },
  { unique: true }
);

export default mongoose.model('Conversation', conversationSchema);
