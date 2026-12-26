import crypto from 'crypto';
import mongoose from 'mongoose';

const attachmentSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    filename: { type: String, default: '', trim: true },
  },
  { _id: false }
);

const replySchema = new mongoose.Schema(
  {
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    authorName: { type: String, default: 'Support' },
    authorEmail: { type: String, default: '' },
    role: {
      type: String,
      enum: ['user', 'admin', 'system'],
      default: 'user',
    },
    body: { type: String, required: true, trim: true },
    attachments: { type: [attachmentSchema], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const supportTicketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      unique: true,
      index: true,
      trim: true,
    },
    /** Optional — set when opener has a GhumDhim account */
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    guestName: { type: String, default: '', trim: true },
    guestEmail: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
      index: true,
    },
    /** Secret in ticket URL so numbers alone cannot be guessed */
    accessToken: {
      type: String,
      default: '',
      index: true,
    },
    subject: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: [
        'general',
        'account',
        'booking',
        'payment',
        'listing',
        'technical',
        'other',
      ],
      default: 'general',
    },
    message: { type: String, required: true, trim: true },
    attachments: { type: [attachmentSchema], default: [] },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'resolved', 'closed'],
      default: 'open',
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    adminReply: { type: String, default: '' },
    replies: { type: [replySchema], default: [] },
    lastActivityAt: { type: Date, default: Date.now, index: true },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

supportTicketSchema.statics.nextTicketNumber = async function nextTicketNumber() {
  let n = 1001 + (await this.countDocuments());
  let ticketNumber = `GD-${n}`;
  while (await this.exists({ ticketNumber })) {
    n += 1;
    ticketNumber = `GD-${n}`;
  }
  return ticketNumber;
};

supportTicketSchema.statics.createAccessToken = function createAccessToken() {
  return crypto.randomBytes(24).toString('hex');
};

export default mongoose.model('SupportTicket', supportTicketSchema);
