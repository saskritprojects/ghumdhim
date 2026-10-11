import nodemailer from 'nodemailer';
import { getClientUrl } from './tokens.js';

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

export async function sendTicketCreatedEmails({
  name,
  email,
  subject,
  category,
  ticketNumber,
  accessToken,
  message,
}) {
  const mailer = getMailer();
  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const admin = process.env.EMAIL_USER;
  const url = ticketUrl(ticketNumber, accessToken);

  await mailer.sendMail({
    from,
    to: admin,
    replyTo: email,
    subject: `[GhumDhim Ticket ${ticketNumber}] ${subject}`,
    text: `New support ticket ${ticketNumber} from ${name} <${email}>\n\nCategory: ${category}\nSubject: ${subject}\n\n${message}\n\nAdmin: ${getClientUrl()}/admin/support`,
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5; color: #1a2433;">
        <h2 style="color: #4caf50; margin-bottom: 8px;">New support ticket</h2>
        <p><strong>Ticket:</strong> ${ticketNumber}</p>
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
    subject: `Ticket ${ticketNumber} opened — GhumDhim`,
    text: `Hi ${name},\n\nYour support ticket ${ticketNumber} (“${subject}”) is open.\n\nTrack replies here:\n${url}\n\nKeep this email — the link opens your private ticket page.\n\n— GhumDhim Team`,
    html: brandShell({
      title: `Ticket ${ticketNumber} opened`,
      bodyHtml: `
        <p>Hi ${name},</p>
        <p>Your support ticket <strong>${ticketNumber}</strong> about <strong>${subject}</strong> is open.</p>
        <p>Use this private link to view admin replies and send updates:</p>
        <p style="margin: 24px 0;">
          <a href="${url}" style="display:inline-block;background:#4caf50;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold;">
            Open ticket ${ticketNumber}
          </a>
        </p>
        <p style="font-size:13px;color:#5b6575;">Or copy this link:<br/><a href="${url}">${url}</a></p>
      `,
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
}) {
  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  const url = ticketUrl(ticketNumber, accessToken);
  const mailer = getMailer();

  await mailer.sendMail({
    from,
    to: email,
    subject: `Update on ticket ${ticketNumber} — GhumDhim`,
    text: `Hi ${name},\n\nThere is a new reply on ticket ${ticketNumber} (“${subject}”).\n\nStatus: ${status}\n\nReply:\n${replyBody}\n\nView the full thread:\n${url}\n\n— GhumDhim Team`,
    html: brandShell({
      title: `Update on ${ticketNumber}`,
      bodyHtml: `
        <p>Hi ${name},</p>
        <p>There is a new reply on ticket <strong>${ticketNumber}</strong> (<em>${subject}</em>).</p>
        <p style="font-size:13px;color:#5b6575;">Status: <strong>${status}</strong></p>
        <p style="white-space:pre-wrap;background:#f3f7f1;border:1px solid #dbe8d5;padding:12px;border-radius:8px;">${replyBody}</p>
        <p style="margin: 24px 0;">
          <a href="${url}" style="display:inline-block;background:#4caf50;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold;">
            View ticket
          </a>
        </p>
      `,
    }),
  });
}
