import mongoose from 'mongoose';

const festivalSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    destination: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Destination',
      default: null,
      index: true,
    },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    description: { type: String, default: '' },
    type: {
      type: String,
      enum: ['festival', 'event'],
      default: 'festival',
    },
  },
  { timestamps: true }
);

festivalSchema.index({ startDate: 1, endDate: 1 });

export default mongoose.model('Festival', festivalSchema);
