import { Router } from 'express';
import SupportTicket from '../models/SupportTicket.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { requireAuth, loadUser, requireRole } from '../utils/auth.js';
import {
  sendTicketCreatedEmails,
  sendTicketReplyEmail,
} from '../utils/mailer.js';
import {
  appendTicketClosedMessage,
  appendTicketResolvedMessage,
  attachmentDocs,
  ticketLabel,
} from '../utils/ticketHelpers.js';
import {
  notifyTicketClosed,
  notifyTicketResolved,
} from '../services/ticketNotify.js';

const router = Router();

export const TICKET_CATEGORIES = [
  'general',
  'account',
  'booking',
  'payment',
  'listing',
  'technical',
  'other',
];
const TICKET_PRIORITIES = ['low', 'medium', 'high'];

function normalizeCategory(value) {
  const raw = String(value || '').toLowerCase().trim();
  return TICKET_CATEGORIES.includes(raw) ? raw : 'general';
}

function normalizePriority(value) {
  const raw = String(value || '').toLowerCase().trim();
  return TICKET_PRIORITIES.includes(raw) ? raw : 'medium';
}

function supportLinkForRole(role, ticketId) {
  if (role === 'admin') return '/admin/support';
  const base =
    role === 'activity' ? '/provider/support' : `/${role || 'tourist'}/support`;
  return ticketId ? `${base}/${ticketId}` : base;
}

function serializeTicket(ticket) {
  const plain = ticket?.toObject ? ticket.toObject() : ticket;
  const replies = Array.isArray(plain.replies)
    ? plain.replies.map((reply) => ({ ...reply }))
    : [];
  // Legacy tickets: surface old adminReply as a thread message if not already present.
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
  return { ...plain, replies };
}

async function notifyAdmins(title, message, link = '/admin/support') {
  try {
    const admins = await User.find({ role: 'admin' }).select('_id').lean();
    await Promise.all(
      admins.map((admin) =>
        Notification.notify(admin._id, { title, message, type: 'support', link })
      )
    );
  } catch (err) {
    console.error('Support notify failed:', err.message);
  }
}

router.get('/meta', (_req, res) => {
  res.json({ categories: TICKET_CATEGORIES, priorities: TICKET_PRIORITIES });
});

router.post('/', requireAuth, loadUser, async (req, res) => {
  try {
    const { subject, category, message, priority, attachments } = req.body;
    const files = attachmentDocs(attachments);
    const errors = {};
    const cleanSubject = String(subject || '').trim();
    const cleanMessage = String(message || '').trim();

    if (cleanSubject.length < 3) {
      errors.subject = 'Subject must be at least 3 characters';
    }
    if (cleanMessage.length < 10) {
      errors.message = 'Please describe the issue in at least 10 characters';
    }
    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    const ticketNumber = await SupportTicket.nextTicketNumber();
    const accessToken = SupportTicket.createAccessToken();
    const now = new Date();
    const guestName = String(req.user.name || 'You').trim().slice(0, 80);
    const guestEmail = String(req.user.email || '')
      .trim()
      .toLowerCase();
    const ticket = await SupportTicket.create({
      ticketNumber,
      accessToken,
      user: req.user._id,
      guestName,
      guestEmail,
      subject: cleanSubject.slice(0, 160),
      category: normalizeCategory(category),
      message: cleanMessage.slice(0, 4000),
      priority: normalizePriority(priority),
      attachments: files,
      lastActivityAt: now,
      replies: [
        {
          author: req.user._id,
          authorName: guestName,
          authorEmail: guestEmail,
          role: 'user',
          body: cleanMessage.slice(0, 4000),
          attachments: files,
          createdAt: now,
        },
      ],
    });

    if (guestEmail) {
      try {
        await sendTicketCreatedEmails({
          name: guestName,
          email: guestEmail,
          subject: ticket.subject,
          category: ticket.category,
          ticketNumber: ticket.ticketNumber,
          accessToken: ticket.accessToken,
          message: ticket.message,
          attachments: ticket.attachments,
        });
      } catch (mailErr) {
        console.error('Logged-in ticket create email failed:', mailErr.message);
      }
    }

    await notifyAdmins(
      'New support ticket',
      `${req.user.name}: ${ticketLabel(ticket)}`
    );

    res.status(201).json({
      message: 'Support ticket submitted',
      ticket: serializeTicket(ticket),
      trackUrl: `/tickets/${ticket.ticketNumber}?key=${ticket.accessToken}`,
    });
  } catch (error) {
    console.error('Create ticket failed:', error.message);
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        message: 'Could not create ticket',
        errors: Object.fromEntries(
          Object.entries(error.errors || {}).map(([key, val]) => [
            key,
            val.message,
          ])
        ),
      });
    }
    res.status(500).json({ message: 'Could not create ticket' });
  }
});

router.get('/mine', requireAuth, loadUser, async (req, res) => {
  try {
    const items = await SupportTicket.find({ user: req.user._id })
      .sort({ lastActivityAt: -1, createdAt: -1 })
      .lean();
    res.json({ items: items.map(serializeTicket) });
  } catch {
    res.status(500).json({ message: 'Could not load tickets' });
  }
});

router.get('/:id', requireAuth, loadUser, async (req, res) => {
  try {
    const ticket = await SupportTicket.findById(req.params.id).lean();
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    const isOwner = String(ticket.user) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Not allowed' });
    }
    res.json({ ticket: serializeTicket(ticket) });
  } catch {
    res.status(500).json({ message: 'Could not load ticket' });
  }
});

router.post('/:id/replies', requireAuth, loadUser, async (req, res) => {
  try {
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

    const isOwner = String(ticket.user) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Not allowed' });
    }
    if (['closed', 'resolved'].includes(ticket.status) && !isAdmin) {
      return res.status(400).json({
        message: 'This ticket is closed. Open a new ticket if you need help.',
      });
    }

    const body = String(req.body.body || req.body.message || '').trim();
    if (body.length < 2) {
      return res.status(400).json({ message: 'Reply is too short' });
    }

    const previousStatus = ticket.status;
    const wasClosed = previousStatus === 'closed';
    const role = isAdmin ? 'admin' : 'user';
    ticket.replies.push({
      author: req.user._id,
      authorName: req.user.name || (isAdmin ? 'Support team' : 'You'),
      role,
      body: body.slice(0, 4000),
    });
    ticket.lastActivityAt = new Date();
    if (isAdmin) {
      ticket.adminReply = body.slice(0, 4000);
      if (ticket.status === 'open') ticket.status = 'in_progress';
      if (req.body.status) ticket.status = req.body.status;
      if (['resolved', 'closed'].includes(ticket.status)) {
        ticket.resolvedAt = new Date();
      }
      if (ticket.status === 'closed' && !wasClosed) {
        appendTicketClosedMessage(ticket, req.user);
      } else if (
        ticket.status === 'resolved' &&
        previousStatus !== 'resolved'
      ) {
        appendTicketResolvedMessage(ticket, req.user);
      }
    } else if (ticket.status === 'resolved') {
      ticket.status = 'open';
      ticket.resolvedAt = null;
    } else if (ticket.status === 'in_progress') {
      ticket.status = 'open';
    }

    if (isAdmin && !ticket.accessToken) {
      ticket.accessToken = SupportTicket.createAccessToken();
    }

    await ticket.save();

    if (isAdmin) {
      if (ticket.status === 'closed' && !wasClosed) {
        await notifyTicketClosed(ticket, body.slice(0, 4000));
      } else if (
        ticket.status === 'resolved' &&
        previousStatus !== 'resolved'
      ) {
        await notifyTicketResolved(ticket, body.slice(0, 4000));
      } else {
        if (ticket.user) {
          const owner = await User.findById(ticket.user).select('role').lean();
          await Notification.notify(ticket.user, {
            title: `Reply on ${ticketLabel(ticket)}`,
            message: `Support replied to “${ticket.subject}”`,
            type: 'support',
            link: supportLinkForRole(owner?.role, ticket._id),
          });
        }
        if (ticket.guestEmail && ticket.accessToken) {
          try {
            await sendTicketReplyEmail({
              name: ticket.guestName || 'there',
              email: ticket.guestEmail,
              subject: ticket.subject,
              ticketNumber: ticket.ticketNumber,
              accessToken: ticket.accessToken,
              replyBody: body.slice(0, 4000),
              status: ticket.status,
              category: ticket.category,
            });
          } catch (mailErr) {
            console.error('Ticket reply email failed:', mailErr.message);
          }
        }
      }
    } else {
      await notifyAdmins(
        'Ticket reply',
        `${req.user.name} replied on ${ticketLabel(ticket)}`
      );
    }

    res.json({
      message: 'Reply added',
      ticket: serializeTicket(ticket),
    });
  } catch (error) {
    console.error('Ticket reply failed:', error.message);
    res.status(500).json({ message: 'Could not add reply' });
  }
});

router.get(
  '/',
  requireAuth,
  loadUser,
  requireRole('admin'),
  async (_req, res) => {
    try {
      const items = await SupportTicket.find({})
        .populate('user', 'name email role')
        .sort({ lastActivityAt: -1, createdAt: -1 })
        .limit(200)
        .lean();
      res.json({ items: items.map(serializeTicket) });
    } catch {
      res.status(500).json({ message: 'Could not load tickets' });
    }
  }
);

router.patch(
  '/:id',
  requireAuth,
  loadUser,
  requireRole('admin'),
  async (req, res) => {
    try {
      const ticket = await SupportTicket.findById(req.params.id);
      if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
      const previousStatus = ticket.status;
      const wasClosed = previousStatus === 'closed';
      const { status, adminReply, priority } = req.body;
      if (status) ticket.status = status;
      if (priority) ticket.priority = priority;
      let replyBody = '';
      if (adminReply !== undefined) {
        replyBody = String(adminReply || '').trim();
        ticket.adminReply = replyBody;
        if (replyBody) {
          ticket.replies.push({
            author: req.user._id,
            authorName: req.user.name || 'Support team',
            role: 'admin',
            body: replyBody.slice(0, 4000),
          });
          ticket.lastActivityAt = new Date();
        }
      }
      if (status === 'resolved' || status === 'closed') {
        ticket.resolvedAt = new Date();
      }
      const justClosed = ticket.status === 'closed' && !wasClosed;
      const justResolved =
        ticket.status === 'resolved' && previousStatus !== 'resolved';
      if (justClosed) {
        appendTicketClosedMessage(ticket, req.user);
        if (!ticket.accessToken) {
          ticket.accessToken = SupportTicket.createAccessToken();
        }
      } else if (justResolved) {
        appendTicketResolvedMessage(ticket, req.user);
        if (!ticket.accessToken) {
          ticket.accessToken = SupportTicket.createAccessToken();
        }
      }
      if (replyBody && !ticket.accessToken) {
        ticket.accessToken = SupportTicket.createAccessToken();
      }
      await ticket.save();

      if (justClosed) {
        await notifyTicketClosed(ticket, replyBody);
      } else if (justResolved) {
        await notifyTicketResolved(ticket, replyBody);
      } else {
        if (ticket.user) {
          const owner = await User.findById(ticket.user).select('role').lean();
          await Notification.notify(ticket.user, {
            title: `Support ticket update: ${ticketLabel(ticket)}`,
            message: `Your ticket ${ticketLabel(ticket)} is now ${ticket.status}.`,
            type: 'support',
            link: supportLinkForRole(owner?.role, ticket._id),
          });
        }
        if (replyBody && ticket.guestEmail && ticket.accessToken) {
          try {
            await sendTicketReplyEmail({
              name: ticket.guestName || 'there',
              email: ticket.guestEmail,
              subject: ticket.subject,
              ticketNumber: ticket.ticketNumber,
              accessToken: ticket.accessToken,
              replyBody,
              status: ticket.status,
              category: ticket.category,
            });
          } catch (mailErr) {
            console.error('Ticket reply email failed:', mailErr.message);
          }
        }
      }

      res.json({
        message: justClosed
          ? 'Ticket closed'
          : justResolved
            ? 'Ticket resolved'
            : 'Ticket updated',
        ticket: serializeTicket(ticket),
      });
    } catch {
      res.status(500).json({ message: 'Could not update ticket' });
    }
  }
);

export default router;
