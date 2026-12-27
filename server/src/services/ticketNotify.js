import User from '../models/User.js';
import Notification from '../models/Notification.js';
import SupportTicket from '../models/SupportTicket.js';
import {
  sendTicketClosedEmail,
  sendTicketResolvedEmail,
} from '../utils/mailer.js';
import {
  TICKET_CLOSED_MESSAGE,
  TICKET_RESOLVED_MESSAGE,
  ticketLabel,
} from '../utils/ticketHelpers.js';

function supportLinkForRole(role, ticketId) {
  if (role === 'admin') return '/admin/support';
  if (role === 'activity') return `/provider/support/${ticketId}`;
  return `/${role || 'tourist'}/support/${ticketId}`;
}

async function ticketRecipient(ticket) {
  let name = String(ticket.guestName || '').trim() || 'there';
  let email = String(ticket.guestEmail || '')
    .trim()
    .toLowerCase();
  let role = '';

  if (ticket.user) {
    const owner = await User.findById(ticket.user._id || ticket.user)
      .select('name email role')
      .lean();
    if (owner?.name) name = owner.name;
    if (owner?.email) email = String(owner.email).trim().toLowerCase();
    role = owner?.role || '';
  }

  return { name, email, role };
}

async function ensureTicketAccessToken(ticket) {
  if (ticket.accessToken) return ticket.accessToken;
  ticket.accessToken = SupportTicket.createAccessToken();
  if (typeof ticket.save === 'function') {
    await ticket.save();
  }
  return ticket.accessToken;
}

export async function notifyTicketResolved(ticket, replyBody = '') {
  const label = ticketLabel(ticket);
  const recipient = await ticketRecipient(ticket);

  if (ticket.user) {
    await Notification.notify(ticket.user._id || ticket.user, {
      title: `Ticket resolved: ${label}`,
      message: TICKET_RESOLVED_MESSAGE,
      type: 'support',
      link: supportLinkForRole(recipient.role, ticket._id),
    });
  }

  if (!recipient.email) return;
  try {
    const accessToken = await ensureTicketAccessToken(ticket);
    await sendTicketResolvedEmail({
      name: recipient.name,
      email: recipient.email,
      subject: ticket.subject,
      ticketNumber: ticket.ticketNumber,
      accessToken,
      category: ticket.category,
      replyBody,
    });
  } catch (mailErr) {
    console.error('Ticket resolve email failed:', mailErr.message);
  }
}

export async function notifyTicketClosed(ticket, replyBody = '') {
  const label = ticketLabel(ticket);
  const recipient = await ticketRecipient(ticket);

  if (ticket.user) {
    await Notification.notify(ticket.user._id || ticket.user, {
      title: `Ticket closed: ${label}`,
      message:
        'Thank you for using GhumDhim. Your ticket is now closed. We hope we have solved your problem.',
      type: 'support',
      link: supportLinkForRole(recipient.role, ticket._id),
    });
  }

  if (!recipient.email) return;
  try {
    const accessToken = await ensureTicketAccessToken(ticket);
    await sendTicketClosedEmail({
      name: recipient.name,
      email: recipient.email,
      subject: ticket.subject,
      ticketNumber: ticket.ticketNumber,
      accessToken,
      category: ticket.category,
      replyBody,
    });
  } catch (mailErr) {
    console.error('Ticket close email failed:', mailErr.message);
  }
}

export { TICKET_CLOSED_MESSAGE };
