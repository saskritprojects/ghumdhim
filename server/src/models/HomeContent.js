import mongoose from 'mongoose';

const homeContentSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['destination', 'hotel', 'guide', 'activity', 'package'],
      required: true,
      unique: true,
    },
    itemIds: [{ type: mongoose.Schema.Types.ObjectId, required: true }],
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

export default mongoose.model('HomeContent', homeContentSchema);
