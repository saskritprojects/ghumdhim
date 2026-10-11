import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { sendGenericEmail } from '../utils/mailer.js';
import { getClientUrl } from '../utils/tokens.js';

let running = false;

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function participantConfig(conversation, side) {
  if (side === 'tourist') {
    return {
      user: conversation.tourist,
      unread: conversation.touristUnread,
      sentField: 'touristDigestSentAt',
      inbox: `${getClientUrl()}/tourist/chat?conversation=${conversation._id}`,
      otherName: conversation.provider?.name || 'your travel provider',
    };
  }
  const role = conversation.providerRole;
  const base = role === 'hotel' ? '/hotel' : role === 'guide' ? '/guide' : '/provider';
  return {
    user: conversation.provider,
    unread: conversation.providerUnread,
    sentField: 'providerDigestSentAt',
    inbox: `${getClientUrl()}${base}/chat?conversation=${conversation._id}`,
    otherName: conversation.tourist?.name || 'a traveller',
  };
}

async function sendSideDigest(conversation, side) {
  const config = participantConfig(conversation, side);
  if (!config.user?.email || !config.unread) return false;
  const sentAt = conversation[config.sentField];
  if (sentAt && conversation.lastMessageAt && sentAt >= conversation.lastMessageAt) {
    return false;
  }

  const latest = await Message.findOne({ conversation: conversation._id })
    .sort({ createdAt: -1 })
    .select('body')
    .lean();
  const preview = String(latest?.body || '')
    .replace(/\s+/g, ' ')
    .slice(0, 180);
  const countLabel = `${config.unread} unread message${config.unread === 1 ? '' : 's'}`;
  const sent = await sendGenericEmail({
    to: config.user.email,
    name: config.user.name,
    subject: `${countLabel} on GhumDhim`,
    text: `Hi ${config.user.name || 'there'},\n\nYou have ${countLabel} from ${config.otherName}.${preview ? `\n\nLatest: "${preview}"` : ''}\n\nOpen your inbox: ${config.inbox}\n\n— GhumDhim Team`,
    title: 'You have unread messages',
    bodyHtml: `
      <p>You have <strong>${countLabel}</strong> from ${escapeHtml(config.otherName)}.</p>
      ${preview ? `<p style="padding:12px;background:#f5f7f9;border-radius:8px;">${escapeHtml(preview)}</p>` : ''}
      <p><a href="${config.inbox}" style="display:inline-block;background:#294d35;color:#fff;text-decoration:none;padding:10px 16px;border-radius:8px;font-weight:bold;">Open inbox</a></p>
    `,
  });
  if (sent) {
    conversation[config.sentField] = new Date();
    return true;
  }
  return false;
}

export async function runChatDigestJob() {
  if (running) return;
  running = true;
  try {
    const quietMinutes = Math.max(
      5,
      Number(process.env.CHAT_DIGEST_QUIET_MINUTES || 15)
    );
    const cutoff = new Date(Date.now() - quietMinutes * 60 * 1000);
    const conversations = await Conversation.find({
      lastMessageAt: { $lte: cutoff },
      $or: [{ touristUnread: { $gt: 0 } }, { providerUnread: { $gt: 0 } }],
    })
      .populate('tourist', 'name email')
      .populate('provider', 'name email')
      .limit(100);

    let sent = 0;
    for (const conversation of conversations) {
      const touristSent = await sendSideDigest(conversation, 'tourist');
      const providerSent = await sendSideDigest(conversation, 'provider');
      if (touristSent || providerSent) await conversation.save();
      sent += Number(touristSent) + Number(providerSent);
    }
    if (sent) console.log(`[chat-digests] sent ${sent} unread-message email(s)`);
  } catch (error) {
    console.warn('[chat-digests] failed:', error.message);
  } finally {
    running = false;
  }
}

export function startChatDigestJob() {
  if (String(process.env.CHAT_DIGEST_ENABLED || 'true').toLowerCase() === 'false') {
    console.log('[chat-digests] disabled');
    return;
  }
  const intervalMs = Math.max(
    15 * 60 * 1000,
    Number(process.env.CHAT_DIGEST_INTERVAL_MS || 60 * 60 * 1000)
  );
  const timer = setInterval(runChatDigestJob, intervalMs);
  timer.unref?.();
  setTimeout(runChatDigestJob, 30 * 1000).unref?.();
  console.log(`[chat-digests] scheduled every ${Math.round(intervalMs / 60000)} min`);
}
