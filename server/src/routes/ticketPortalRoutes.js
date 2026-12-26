import { Router } from 'express';
import SupportTicket from '../models/SupportTicket.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { optionalAuth } from '../utils/auth.js';
import { sendTicketCreatedEmails } from '../utils/mailer.js';
import { attachmentDocs, ticketLabel } from '../utils/ticketHelpers.js';

const router = Router();

/** Attach req.user when a valid Bearer token is present; guests stay anonymous. */
async function optionalLoadUser(req, _res, next) {
  if (!req.auth?.sub) {
    req.user = null;
    return next();
  }
  try {
    const user = await User.findById(req.auth.sub).select('name email role');
    req.user = user || null;
  } catch {
    req.user = null;
  }
  return next();
}

const CATEGORIES = [
  'general',
  'account',
  'booking',
  'payment',
  'listing',
  'technical',
  'other',
];
const PRIORITIES = ['low', 'medium', 'high'];

function normalizeCategory(value) {
  const raw = String(value || '').toLowerCase().trim();
  return CATEGORIES.includes(raw) ? raw : 'general';
}

function normalizePriority(value) {
  const raw = String(value || '').toLowerCase().trim();
  return PRIORITIES.includes(raw) ? raw : 'medium';
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function publicTicket(ticket, { includeKey = false } = {}) {
  const plain = ticket?.toObject ? ticket.toObject() : { ...ticket };
  const replies = Array.isArray(plain.replies) ? [...plain.replies] : [];
  if (
    plain.adminReply &&
    !replies.some(
      (r) => r.role === 'admin' && String(r.body) === String(plain.adminReply)
    )
  ) {
    replies.push({
      _id: `legacy-${plain._id}`,
      authorName: 'Support team',
      role: 'admin',
      body: plain.adminReply,
      createdAt: plain.updatedAt || plain.resolvedAt || plain.createdAt,
    });
  }
  if (plain.attachments?.length) {
    const firstUser = replies.find((reply) => reply.role === 'user');
    if (firstUser && !(firstUser.attachments || []).length) {
      firstUser.attachments = plain.attachments;
    }
  }

  return {
    _id: plain._id,
    ticketNumber: plain.ticketNumber,
    subject: plain.subject,
    category: plain.category,
    priority: plain.priority,
    status: plain.status,
    message: plain.message,
    guestName: plain.guestName,
    guestEmail: plain.guestEmail,
    attachments: plain.attachments || [],
    replies: replies.map((r) => ({
      _id: r._id,
      authorName: r.authorName,
      role: r.role,
      body: r.body,
      attachments: r.attachments || [],
      createdAt: r.createdAt,
    })),
    lastActivityAt: plain.lastActivityAt,
    createdAt: plain.createdAt,
    resolvedAt: plain.resolvedAt,
    ...(includeKey ? { accessToken: plain.accessToken } : {}),
  };
}

async function findAuthorizedTicket(ticketNumber, { key, email } = {}) {
  const code = String(ticketNumber || '').trim().toUpperCase();
  if (!code) return null;
  const ticket = await SupportTicket.findOne({ ticketNumber: code });
  if (!ticket) return null;

  const keyOk =
    key && ticket.accessToken && String(key) === String(ticket.accessToken);
  const emailOk =
    email &&
    ticket.guestEmail &&
    String(email).trim().toLowerCase() === String(ticket.guestEmail).toLowerCase();

  if (!keyOk && !emailOk) return { ticket: null, denied: true };
  return { ticket, denied: false };
}

async function notifyAdmins(title, message) {
  try {
    const admins = await User.find({ role: 'admin' }).select('_id').lean();
    await Promise.all(
      admins.map((admin) =>
        Notification.notify(admin._id, {
          title,
          message,
          type: 'support',
          link: '/admin/support',
        })
      )
    );
  } catch (err) {
    console.error('Ticket portal notify failed:', err.message);
  }
}

router.get('/meta', (_req, res) => {
  res.json({ categories: CATEGORIES, priorities: PRIORITIES });
});

/** Create a ticket with only name + email (login optional). */
router.post('/', optionalAuth, optionalLoadUser, async (req, res) => {
  try {
    const name = String(req.body.name || req.user?.name || '').trim();
    const email = String(req.body.email || req.user?.email || '')
      .trim()
      .toLowerCase();
    const subject = String(req.body.subject || '').trim();
    const message = String(req.body.message || '').trim();
    const files = attachmentDocs(req.body.attachments);
    const errors = {};

    if (name.length < 2) errors.name = 'Name is required';
    if (!isEmail(email)) errors.email = 'A valid email is required';
    if (subject.length < 3) errors.subject = 'Subject must be at least 3 characters';
    if (message.length < 10) {
      errors.message = 'Please describe the issue in at least 10 characters';
    }
    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    const ticketNumber = await SupportTicket.nextTicketNumber();
    const accessToken = SupportTicket.createAccessToken();
    const now = new Date();

    const ticket = await SupportTicket.create({
      ticketNumber,
      accessToken,
      user: req.user?._id || null,
      guestName: name.slice(0, 80),
      guestEmail: email,
      subject: subject.slice(0, 160),
      category: normalizeCategory(req.body.category),
      priority: normalizePriority(req.body.priority),
      message: message.slice(0, 4000),
      attachments: files,
      lastActivityAt: now,
      replies: [
        {
          author: req.user?._id || null,
          authorName: name.slice(0, 80),
          authorEmail: email,
          role: 'user',
          body: message.slice(0, 4000),
          attachments: files,
          createdAt: now,
        },
      ],
    });

    try {
      await sendTicketCreatedEmails({
        name,
        email,
        subject: ticket.subject,
        category: ticket.category,
        ticketNumber: ticket.ticketNumber,
        accessToken: ticket.accessToken,
        message: ticket.message,
        attachments: ticket.attachments,
      });
    } catch (mailErr) {
      console.error('Ticket create email failed:', mailErr.message);
    }

    await notifyAdmins(
      'New support ticket',
      `${ticketLabel(ticket)} (${email})`
    );

    res.status(201).json({
      message: `Ticket ${ticketLabel(ticket)} created. Check your email for the tracking link.`,
      ticket: publicTicket(ticket, { includeKey: true }),
      trackUrl: `/tickets/${ticket.ticketNumber}?key=${ticket.accessToken}`,
    });
  } catch (error) {
    console.error('Public ticket create failed:', error.message);
    res.status(500).json({ message: 'Could not create ticket' });
  }
});

/** Unlock a ticket with ticket number + email (no key yet). */
router.post('/track', async (req, res) => {
  try {
    const ticketNumber = String(req.body.ticketNumber || '')
      .trim()
      .toUpperCase();
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!ticketNumber || !isEmail(email)) {
      return res.status(400).json({
        message: 'Ticket number and email are required',
      });
    }

    const ticket = await SupportTicket.findOne({ ticketNumber });
    if (!ticket || String(ticket.guestEmail).toLowerCase() !== email) {
      return res.status(404).json({
        message: 'No ticket found for that number and email',
      });
    }

    if (!ticket.accessToken) {
      ticket.accessToken = SupportTicket.createAccessToken();
      await ticket.save();
    }

    res.json({
      message: 'Ticket found',
      ticket: publicTicket(ticket, { includeKey: true }),
      trackUrl: `/tickets/${ticket.ticketNumber}?key=${ticket.accessToken}`,
    });
  } catch {
    res.status(500).json({ message: 'Could not look up ticket' });
  }
});

/** Open ticket page with ?key= or after track. */
router.get('/:ticketNumber', async (req, res) => {
  try {
    const key = req.query.key || req.query.t || '';
    const email = req.query.email || '';
    const result = await findAuthorizedTicket(req.params.ticketNumber, {
      key,
      email,
    });
    if (result?.denied) {
      return res.status(403).json({
        message: 'Use your email ticket link, or track with ticket number + email',
      });
    }
    if (!result?.ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }
    res.json({ ticket: publicTicket(result.ticket) });
  } catch {
    res.status(500).json({ message: 'Could not load ticket' });
  }
});

/** Guest / opener reply on their ticket. */
router.post('/:ticketNumber/replies', async (req, res) => {
  try {
    const key = req.body.key || req.query.key || '';
    const email = req.body.email || '';
    const body = String(req.body.body || req.body.message || '').trim();
    if (body.length < 2) {
      return res.status(400).json({ message: 'Reply is too short' });
    }

    const result = await findAuthorizedTicket(req.params.ticketNumber, {
      key,
      email,
    });
    if (result?.denied) {
      return res.status(403).json({ message: 'Not allowed to reply on this ticket' });
    }
    if (!result?.ticket) {
      return res.status(404).json({ message: 'Ticket not found' });
    }

    const ticket = result.ticket;
    if (['closed', 'resolved'].includes(ticket.status)) {
      return res.status(400).json({
        message: 'This ticket is closed. Create a new ticket if you need more help.',
      });
    }

    ticket.replies.push({
      author: null,
      authorName: ticket.guestName || 'You',
      authorEmail: ticket.guestEmail,
      role: 'user',
      body: body.slice(0, 4000),
    });
    ticket.lastActivityAt = new Date();
    if (ticket.status === 'in_progress') ticket.status = 'open';
    await ticket.save();

    await notifyAdmins(
      'Ticket reply',
      `${ticketLabel(ticket)}: new reply from ${ticket.guestEmail}`
    );

    res.json({
      message: 'Reply added',
      ticket: publicTicket(ticket),
    });
  } catch (error) {
    console.error('Public ticket reply failed:', error.message);
    res.status(500).json({ message: 'Could not add reply' });
  }
});

export default router;
