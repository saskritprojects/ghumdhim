import mongoose from 'mongoose';

const wishlistItemSchema = new mongoose.Schema(
  {
    itemType: {
      type: String,
      enum: ['destination', 'hotel', 'guide', 'activity', 'package'],
      required: true,
    },
    itemId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const wishlistSchema = new mongoose.Schema(
  {
    tourist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    items: { type: [wishlistItemSchema], default: [] },
  },
  { timestamps: true }
);

export default mongoose.model('Wishlist', wishlistSchema);
