import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    roles: {
      type: [
        {
          type: String,
          enum: ['tourist', 'hotel', 'guide', 'activity', 'admin'],
        },
      ],
      default: [],
    },
    link: { type: String, default: '', trim: true },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
      index: true,
    },
    audienceCount: { type: Number, default: 0 },
    sendEmail: { type: Boolean, default: false },
    emailedCount: { type: Number, default: 0 },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Announcement', announcementSchema);
