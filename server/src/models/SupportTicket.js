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
    legacyTicketNumber: {
      type: String,
      default: '',
      trim: true,
      index: true,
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

export const TICKET_ID_PREFIX = 'GHUMDHIM-SUPPORT';

export function formatTicketId(year, sequence) {
  return `${TICKET_ID_PREFIX}-${year}-${String(sequence).padStart(6, '0')}`;
}

supportTicketSchema.statics.nextTicketNumber = async function nextTicketNumber() {
  const year = new Date().getFullYear();
  const prefix = `${TICKET_ID_PREFIX}-${year}-`;
  const latest = await this.findOne({ ticketNumber: new RegExp(`^${prefix}`) })
    .sort({ ticketNumber: -1 })
    .select('ticketNumber')
    .lean();
  let sequence = 1;
  if (latest?.ticketNumber) {
    const part = Number(String(latest.ticketNumber).slice(prefix.length));
    if (Number.isFinite(part) && part > 0) sequence = part + 1;
  }
  let ticketNumber = formatTicketId(year, sequence);
  while (await this.exists({ ticketNumber })) {
    sequence += 1;
    ticketNumber = formatTicketId(year, sequence);
  }
  return ticketNumber;
};

supportTicketSchema.statics.findByPublicId = async function findByPublicId(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const code = raw.toUpperCase();
  return this.findOne({
    $or: [
      { ticketNumber: code },
      { ticketNumber: raw },
      { legacyTicketNumber: code },
      { legacyTicketNumber: raw },
    ],
  });
};

supportTicketSchema.statics.migrateLegacyTicketNumbers =
  async function migrateLegacyTicketNumbers() {
    const legacy = await this.find({
      ticketNumber: { $regex: /^GD-\d+$/i },
    }).select('_id ticketNumber createdAt');
    let updated = 0;
    for (const ticket of legacy) {
      const year = new Date(ticket.createdAt || Date.now()).getFullYear();
      const oldNumber = String(ticket.ticketNumber || '').toUpperCase();
      const digits = Number(oldNumber.replace(/^GD-/i, ''));
      let sequence = Number.isFinite(digits) && digits > 0 ? digits : 1;
      let ticketNumber = formatTicketId(year, sequence);
      while (
        await this.exists({
          ticketNumber,
          _id: { $ne: ticket._id },
        })
      ) {
        sequence += 1;
        ticketNumber = formatTicketId(year, sequence);
      }
      ticket.legacyTicketNumber = oldNumber;
      ticket.ticketNumber = ticketNumber;
      await ticket.save();
      updated += 1;
    }
    return updated;
  };

supportTicketSchema.statics.createAccessToken = function createAccessToken() {
  return crypto.randomBytes(24).toString('hex');
};

export default mongoose.model('SupportTicket', supportTicketSchema);
