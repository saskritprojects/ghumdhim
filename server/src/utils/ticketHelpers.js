const UPLOAD_PATH_RE = /^\/uploads\/[A-Za-z0-9._-]+$/;

export const TICKET_CLOSED_MESSAGE =
  'Thank you for using GhumDhim. Your ticket is now closed. We hope we have solved your problem. If you still need help, please open a new ticket.';

export const TICKET_RESOLVED_MESSAGE =
  'Thank you for using GhumDhim. Your ticket is now resolved. We hope we have solved your problem. If you still need help, reply on this ticket or open a new one.';

export function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function ticketLabel(ticket) {
  const number = String(ticket?.ticketNumber || '').trim() || 'Support ticket';
  const subject = String(ticket?.subject || '').trim();
  return subject ? `${number} · ${subject}` : number;
}

export function sanitizeUploadUrls(list, max = 4) {
  const items = Array.isArray(list) ? list : [];
  const urls = [];
  for (const item of items) {
    const raw =
      typeof item === 'string'
        ? item
        : item?.url || item?.src || item?.path || '';
    const url = String(raw || '').trim();
    if (!UPLOAD_PATH_RE.test(url)) continue;
    if (!urls.includes(url)) urls.push(url);
    if (urls.length >= max) break;
  }
  return urls;
}

export function attachmentDocs(urls) {
  return sanitizeUploadUrls(urls).map((url) => ({
    url,
    filename: url.split('/').pop() || '',
  }));
}

function appendTicketSystemMessage(ticket, body, actor = null) {
  if (!ticket) return false;
  const replies = Array.isArray(ticket.replies) ? ticket.replies : [];
  const already = replies.some(
    (reply) => reply.role === 'system' && String(reply.body) === body
  );
  if (already) return false;
  ticket.replies.push({
    author: actor?._id || null,
    authorName: 'GhumDhim Support',
    role: 'system',
    body,
  });
  ticket.lastActivityAt = new Date();
  return true;
}

export function appendTicketClosedMessage(ticket, actor = null) {
  return appendTicketSystemMessage(ticket, TICKET_CLOSED_MESSAGE, actor);
}

export function appendTicketResolvedMessage(ticket, actor = null) {
  return appendTicketSystemMessage(ticket, TICKET_RESOLVED_MESSAGE, actor);
}

export function publicApiUrl() {
  const fromEnv = String(
    process.env.API_PUBLIC_URL || process.env.SERVER_URL || ''
  )
    .trim()
    .replace(/\/$/, '');
  if (fromEnv) return fromEnv;
  return `http://localhost:${process.env.PORT || 5000}`;
}

export function absoluteUploadUrl(url) {
  const value = String(url || '').trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith('/')) return `${publicApiUrl()}${value}`;
  return value;
}
