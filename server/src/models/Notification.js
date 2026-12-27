import mongoose from 'mongoose';
import { emitToUser } from '../utils/realtime.js';

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: [
        'system',
        'booking',
        'chat',
        'verification',
        'refund',
        'reschedule',
        'announcement',
        'support',
        'offer',
      ],
      default: 'system',
    },
    link: { type: String, default: '' },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

notificationSchema.statics.notify = async function notify(
  userId,
  { title, message, type = 'system', link = '', meta = {} }
) {
  const created = await this.create({
    user: userId,
    title,
    message,
    type,
    link,
    meta,
  });
  emitToUser(userId, 'notification:new', created);
  emitToUser(userId, 'sidebar:update', { type: created.type, id: created._id });
  return created;
};

export default mongoose.model('Notification', notificationSchema);
