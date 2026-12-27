import nodemailer from 'nodemailer';
import { getClientUrl } from './tokens.js';
import {
  absoluteUploadUrl,
  escapeHtml,
  ticketLabel,
} from './ticketHelpers.js';

let transporter;

export function getMailer() {
  if (transporter) return transporter;

  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;

  if (!user || !pass) {
    throw new Error('EMAIL_USER and EMAIL_PASS must be set in server/.env');
  }

  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user,
      pass,
    },
  });

  return transporter;
}

export async function verifyMailer() {
  const mailer = getMailer();
  await mailer.verify();
  return true;
}

function brandShell({ title, bodyHtml }) {
  return `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1a2433; max-width: 560px; margin: 0 auto;">
      <h2 style="color: #4c7733; margin-bottom: 8px;">${title}</h2>
      ${bodyHtml}
      <p style="margin-top: 24px; color: #5b6575; font-size: 13px;">
        Plan. Explore. Experience Nepal.<br/>— The GhumDhim Team
      </p>
    </div>
  `;
}

export async function sendVerificationEmail({ name, email, token, otp }) {
  const mailer = getMailer();
  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const verifyUrl = `${getClientUrl()}/verify-email?token=${encodeURIComponent(token)}`;

  await mailer.sendMail({
    from,
    to: email,
    subject: 'Verify your GhumDhim email',
    text: `Hi ${name},\n\nWelcome to GhumDhim! Your verification code is ${otp}. It expires in 10 minutes.\n\nYou can also verify by opening this link:\n${verifyUrl}\n\nThe link expires in 24 hours.\n\nIf you did not create an account, you can ignore this email.`,
    html: brandShell({
      title: 'Verify your email',
      bodyHtml: `
        <p>Hi ${name},</p>
        <p>Welcome to GhumDhim! Please verify your email to finish creating your account.</p>
        <div style="margin:20px 0;padding:16px;text-align:center;background:#f3f7f1;border:1px solid #dbe8d5;border-radius:10px;">
          <div style="font-size:12px;color:#5b6575;text-transform:uppercase;letter-spacing:1px;">Verification code</div>
          <div style="margin-top:6px;font-size:30px;font-weight:800;letter-spacing:8px;color:#274b2d;">${otp}</div>
          <div style="margin-top:6px;font-size:12px;color:#5b6575;">Expires in 10 minutes</div>
        </div>
        <p style="font-size:13px;color:#5b6575;">Or verify instantly with the secure link:</p>
        <p style="margin: 24px 0;">
          <a href="${verifyUrl}" style="display:inline-block;background:#4c7733;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold;">
            Verify Email
          </a>
        </p>
        <p style="font-size:13px;color:#5b6575;">Or copy this link:<br/><a href="${verifyUrl}">${verifyUrl}</a></p>
        <p style="font-size:13px;color:#5b6575;">This link expires in 24 hours.</p>
      `,
    }),
  });
}

export async function sendPasswordResetEmail({ name, email, token }) {
  const mailer = getMailer();
  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const resetUrl = `${getClientUrl()}/reset-password?token=${encodeURIComponent(token)}`;

  await mailer.sendMail({
    from,
    to: email,
    subject: 'Reset your GhumDhim password',
    text: `Hi ${name},\n\nWe received a request to reset your password. Open this link to choose a new one:\n${resetUrl}\n\nThis link expires in 1 hour.\n\nIf you did not request a reset, you can ignore this email.`,
    html: brandShell({
      title: 'Reset your password',
      bodyHtml: `
        <p>Hi ${name},</p>
        <p>We received a request to reset your GhumDhim password.</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="display:inline-block;background:#4c7733;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold;">
            Reset Password
          </a>
        </p>
        <p style="font-size:13px;color:#5b6575;">Or copy this link:<br/><a href="${resetUrl}">${resetUrl}</a></p>
        <p style="font-size:13px;color:#5b6575;">This link expires in 1 hour. If you did not request this, ignore this email.</p>
      `,
    }),
  });
}

export async function sendGenericEmail({
  to,
  name,
  subject,
  text,
  html,
  title,
  bodyHtml,
}) {
  try {
    const mailer = getMailer();
    const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
    const displayName = name || 'traveller';
    const resolvedTitle = title || subject;
    const resolvedText =
      text ||
      `Hi ${displayName},\n\n${subject}\n\n— GhumDhim Team\nPlan. Explore. Experience Nepal.`;

    await mailer.sendMail({
      from,
      to,
      subject,
      text: resolvedText,
      html:
        html ||
        brandShell({
          title: resolvedTitle,
          bodyHtml:
            bodyHtml ||
            `<p>Hi ${displayName},</p><p>${resolvedText.replace(/\n/g, '<br/>')}</p>`,
        }),
    });
    return true;
  } catch (error) {
    console.warn('sendGenericEmail failed:', error.message);
    return false;
  }
}

export async function sendBookingEmail({
  to,
  name,
  subject,
  text,
  html,
  headline,
  detailsHtml,
}) {
  return sendGenericEmail({
    to,
    name,
    subject: subject || 'GhumDhim booking update',
    text,
    html,
    title: headline || subject,
    bodyHtml: detailsHtml
      ? `<p>Hi ${name || 'there'},</p>${detailsHtml}`
      : undefined,
  });
}

export async function sendContactEmails({
  name,
  email,
  subject,
  category,
  message,
}) {
  const mailer = getMailer();
  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const admin = process.env.EMAIL_USER;

  await mailer.sendMail({
    from,
    to: admin,
    replyTo: email,
    subject: `[GhumDhim Contact] ${category}: ${subject}`,
    text: `New contact message from ${name} <${email}>\n\nCategory: ${category}\nSubject: ${subject}\n\n${message}`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #1a2433;">
        <h2 style="color: #4caf50; margin-bottom: 8px;">New Contact Message</h2>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Category:</strong> ${category}</p>
        <p><strong>Subject:</strong> ${subject}</p>
        <p style="margin-top: 16px;"><strong>Message:</strong></p>
        <p style="white-space: pre-wrap; background: #f5f6f8; padding: 12px; border-radius: 8px;">${message}</p>
      </div>
    `,
  });

  await mailer.sendMail({
    from,
    to: email,
    subject: 'We received your message — GhumDhim',
    text: `Hi ${name},\n\nThanks for contacting GhumDhim. We received your message about "${subject}" and will get back to you soon.\n\n— GhumDhim Team\nPlan. Explore. Experience Nepal.`,
    html: brandShell({
      title: 'Thanks for contacting GhumDhim',
      bodyHtml: `
        <p>Hi ${name},</p>
        <p>We received your message about <strong>${subject}</strong> (${category}) and our team will reply soon.</p>
      `,
    }),
  });
}

function ticketUrl(ticketNumber, accessToken) {
  return `${getClientUrl()}/tickets/${encodeURIComponent(ticketNumber)}?key=${encodeURIComponent(accessToken)}`;
}

function ticketImagesHtml(urls = []) {
  const images = (Array.isArray(urls) ? urls : [])
    .map((url) => absoluteUploadUrl(typeof url === 'string' ? url : url?.url))
    .filter(Boolean);
  if (!images.length) return '';
  return `
    <p style="margin:16px 0 8px;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#5b6575;">Attached images</p>
    <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
      <tr>
        ${images
          .map(
            (src) => `
          <td style="padding:0 8px 8px 0;">
            <a href="${escapeHtml(src)}" target="_blank" rel="noreferrer">
              <img src="${escapeHtml(src)}" alt="Ticket attachment" width="120" style="display:block;width:120px;height:90px;object-fit:cover;border:1px solid #dbe8d5;border-radius:8px;" />
            </a>
          </td>`
          )
          .join('')}
      </tr>
    </table>
  `;
}

function ticketMailShell({
  eyebrow,
  title,
  introHtml,
  ticketNumber,
  subject,
  category,
  status,
  messageLabel,
  message,
  extraHtml = '',
  ctaLabel,
  ctaUrl,
  attachments = [],
}) {
  const safeTitle = escapeHtml(title);
  const safeNumber = escapeHtml(ticketNumber || 'Support ticket');
  const safeSubject = escapeHtml(subject || 'Support request');
  const safeCategory = escapeHtml(category || 'general');
  const safeStatus = escapeHtml(String(status || 'open').replace('_', ' '));
  const safeMessage = escapeHtml(message || '').replace(/\n/g, '<br/>');
  const safeUrl = escapeHtml(ctaUrl || getClientUrl());

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f7f5;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;">
      <tr>
        <td align="center">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #dbe8d5;border-radius:14px;overflow:hidden;">
            <tr>
              <td style="background:#4caf50;padding:18px 24px;color:#ffffff;">
                <div style="font-size:12px;letter-spacing:0.08em;text-transform:uppercase;opacity:0.92;">GhumDhim Support</div>
                <div style="margin-top:4px;font-size:22px;font-weight:700;line-height:1.3;">${safeTitle}</div>
                <div style="margin-top:4px;font-size:13px;opacity:0.95;">${escapeHtml(eyebrow || 'Help desk update')}</div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;color:#1a2433;line-height:1.6;font-size:15px;">
                ${introHtml}
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;background:#f7faf6;border:1px solid #dbe8d5;border-radius:10px;">
                  <tr>
                    <td style="padding:14px 16px;">
                      <div style="font-size:12px;color:#5b6575;text-transform:uppercase;letter-spacing:0.04em;">Ticket ID</div>
                      <div style="margin-top:4px;font-size:16px;font-weight:700;color:#274b2d;">${safeNumber}</div>
                      <div style="margin-top:10px;font-size:12px;color:#5b6575;text-transform:uppercase;letter-spacing:0.04em;">Subject</div>
                      <div style="margin-top:4px;font-size:15px;font-weight:700;color:#1a2433;">${safeSubject}</div>
                      <div style="margin-top:12px;font-size:13px;color:#5b6575;">
                        Category: <strong style="color:#1a2433;">${safeCategory}</strong>
                        &nbsp;·&nbsp;
                        Status: <strong style="color:#1a2433;text-transform:capitalize;">${safeStatus}</strong>
                      </div>
                    </td>
                  </tr>
                </table>
                ${
                  message
                    ? `<p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#5b6575;">${escapeHtml(messageLabel || 'Message')}</p>
                <div style="white-space:pre-wrap;background:#f8fafc;border:1px solid #e6e9ef;border-radius:10px;padding:12px 14px;color:#1a2433;">${safeMessage}</div>`
                    : ''
                }
                ${ticketImagesHtml(attachments)}
                ${extraHtml}
                ${
                  ctaUrl
                    ? `<p style="margin:24px 0 8px;">
                  <a href="${safeUrl}" style="display:inline-block;background:#4caf50;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:700;">
                    ${escapeHtml(ctaLabel || 'Open ticket')}
                  </a>
                </p>
                <p style="margin:0;font-size:13px;color:#5b6575;">Or copy this private link:<br/><a href="${safeUrl}" style="color:#1e88e5;">${safeUrl}</a></p>`
                    : ''
                }
              </td>
            </tr>
            <tr>
              <td style="padding:16px 24px 20px;background:#f7faf6;border-top:1px solid #dbe8d5;color:#5b6575;font-size:12px;line-height:1.5;">
                This is a system generated email from GhumDhim Support.<br/>
                Please keep this message for your records.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `;
}

export async function sendTicketCreatedEmails({
  name,
  email,
  subject,
  category,
  ticketNumber,
  accessToken,
  message,
  attachments = [],
}) {
  const mailer = getMailer();
  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const admin = process.env.EMAIL_USER;
  const url = ticketUrl(ticketNumber, accessToken);
  const label = ticketLabel({ ticketNumber, subject });
  const imageLines = (attachments || [])
    .map((item) => absoluteUploadUrl(typeof item === 'string' ? item : item?.url))
    .filter(Boolean);

  await mailer.sendMail({
    from,
    to: admin,
    replyTo: email,
    subject: `[GhumDhim] New ticket ${label}`,
    text: `New support ticket from ${name} <${email}>\n\nTicket: ${label}\nCategory: ${category}\n\n${message}${
      imageLines.length ? `\n\nImages:\n${imageLines.join('\n')}` : ''
    }\n\nAdmin: ${getClientUrl()}/admin/support`,
    html: ticketMailShell({
      eyebrow: 'A new help desk ticket needs review',
      title: 'New support ticket',
      introHtml: `<p style="margin:0 0 8px;">Hi admin,</p><p style="margin:0;">${escapeHtml(name)} (${escapeHtml(email)}) opened a support ticket.</p>`,
      ticketNumber,
      subject,
      category,
      status: 'open',
      messageLabel: 'Message',
      message,
      attachments,
      ctaLabel: 'Open admin support',
      ctaUrl: `${getClientUrl()}/admin/support`,
    }),
  });

  await mailer.sendMail({
    from,
    to: email,
    subject: `Ticket opened: ${label} — GhumDhim`,
    text: `Hi ${name},\n\nYour support ticket is open.\n\nTicket: ${label}\nCategory: ${category}\n\nTrack replies here:\n${url}\n\nKeep this email — the link opens your private ticket page.\n\nThis is a system generated email from GhumDhim Support.`,
    html: ticketMailShell({
      eyebrow: 'We received your request',
      title: 'Your support ticket is open',
      introHtml: `<p style="margin:0 0 8px;">Hi ${escapeHtml(name)},</p><p style="margin:0;">Thank you for contacting GhumDhim. Your ticket is open, and our support team will reply in the ticket thread.</p>`,
      ticketNumber,
      subject,
      category,
      status: 'open',
      messageLabel: 'Your message',
      message,
      attachments,
      ctaLabel: 'Open your ticket',
      ctaUrl: url,
    }),
  });
}

export async function sendTicketReplyEmail({
  name,
  email,
  subject,
  ticketNumber,
  accessToken,
  replyBody,
  status,
  category,
}) {
  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const url = ticketUrl(ticketNumber, accessToken);
  const mailer = getMailer();
  const label = ticketLabel({ ticketNumber, subject });

  await mailer.sendMail({
    from,
    to: email,
    subject: `Reply on ${label} — GhumDhim`,
    text: `Hi ${name},\n\nThere is a new reply on your support ticket.\n\nTicket: ${label}\nStatus: ${status}\n\nReply:\n${replyBody}\n\nView the full thread:\n${url}\n\nThis is a system generated email from GhumDhim Support.`,
    html: ticketMailShell({
      eyebrow: 'Support team reply',
      title: 'New reply on your ticket',
      introHtml: `<p style="margin:0 0 8px;">Hi ${escapeHtml(name)},</p><p style="margin:0;">There is a new reply on your GhumDhim support ticket.</p>`,
      ticketNumber,
      subject,
      category,
      status,
      messageLabel: 'Support reply',
      message: replyBody,
      ctaLabel: 'View ticket',
      ctaUrl: url,
    }),
  });
}

export async function sendTicketResolvedEmail({
  name,
  email,
  subject,
  ticketNumber,
  accessToken,
  category,
  replyBody = '',
}) {
  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const url = ticketUrl(ticketNumber, accessToken);
  const mailer = getMailer();
  const label = ticketLabel({ ticketNumber, subject });
  const resolveNote =
    'Thank you for using GhumDhim. Your support ticket is now resolved. We hope we have solved your problem. If you still need help, open the ticket or create a new one.';

  await mailer.sendMail({
    from,
    to: email,
    subject: `Ticket resolved: ${label} — GhumDhim`,
    text: `Hi ${name},\n\n${resolveNote}\n\nTicket ID: ${ticketNumber || label}\nSubject: ${subject || ''}${
      replyBody ? `\n\nSupport reply:\n${replyBody}` : ''
    }\n\nView the ticket:\n${url}\n\nThis is a system generated email from GhumDhim Support.`,
    html: ticketMailShell({
      eyebrow: 'Help desk update',
      title: 'Your support ticket is resolved',
      introHtml: `<p style="margin:0 0 8px;">Hi ${escapeHtml(name)},</p><p style="margin:0;">${escapeHtml(resolveNote)}</p>`,
      ticketNumber,
      subject,
      category,
      status: 'resolved',
      messageLabel: replyBody ? 'Support reply' : '',
      message: replyBody,
      ctaLabel: 'View resolved ticket',
      ctaUrl: url,
    }),
  });
}

export async function sendTicketClosedEmail({
  name,
  email,
  subject,
  ticketNumber,
  accessToken,
  category,
  replyBody = '',
}) {
  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const url = ticketUrl(ticketNumber, accessToken);
  const mailer = getMailer();
  const label = ticketLabel({ ticketNumber, subject });
  const closeNote =
    'Thank you for using GhumDhim. Your support ticket is now closed. This request is complete, and we hope we have solved your problem. If you still need help, please open a new ticket.';

  await mailer.sendMail({
    from,
    to: email,
    subject: `Ticket closed: ${label} — GhumDhim`,
    text: `Hi ${name},\n\n${closeNote}\n\nTicket ID: ${ticketNumber || label}\nSubject: ${subject || ''}${
      replyBody ? `\n\nSupport reply:\n${replyBody}` : ''
    }\n\nView the closed ticket:\n${url}\n\nThis is a system generated email from GhumDhim Support.`,
    html: ticketMailShell({
      eyebrow: 'Help desk update',
      title: 'Your support ticket is closed',
      introHtml: `<p style="margin:0 0 8px;">Hi ${escapeHtml(name)},</p><p style="margin:0;">${escapeHtml(closeNote)}</p>`,
      ticketNumber,
      subject,
      category,
      status: 'closed',
      messageLabel: replyBody ? 'Support reply' : '',
      message: replyBody,
      extraHtml: `<p style="margin:16px 0 0;font-size:13px;color:#5b6575;">Keep this email for your records. The ticket ID above identifies this closed request.</p>`,
      ctaLabel: 'View closed ticket',
      ctaUrl: url,
    }),
  });
}
