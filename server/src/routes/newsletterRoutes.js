import { Router } from 'express';
import { sendGenericEmail } from '../utils/mailer.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.post('/subscribe', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email?.trim() || !EMAIL_RE.test(email.trim())) {
      return res.status(400).json({
        message: 'Please enter a valid email address',
      });
    }

    const subscriberEmail = email.trim();

    const sent = await sendGenericEmail({
      to: subscriberEmail,
      name: 'Traveler',
      subject: 'Thanks for subscribing to GhumDhim',
      title: 'Thanks for subscribing!',
      text: `Hi!\n\nThanks for subscribing to GhumDhim.\n\n— The GhumDhim Team\nPlan. Explore. Experience Nepal.`,
      bodyHtml: `
        <p>Hi there,</p>
        <p>Thanks for subscribing to <strong>GhumDhim</strong>!</p>
        <p>Keep an eye on your inbox for Nepal travel inspiration and exclusive offers.</p>
        <p style="margin-top: 18px;">— The GhumDhim Team</p>
      `,
    });

    if (!sent) {
      return res.status(503).json({
        message: 'Could not subscribe right now. Please try again later.',
      });
    }

    return res.json({
      message: 'Thanks for subscribing!',
    });
  } catch (error) {
    console.error('Newsletter subscribe failed:', error.message);
    return res.status(500).json({
      message: 'Could not subscribe. Please try again.',
    });
  }
});

router.post('/unsubscribe', async (req, res) => {
  try {
    const { email } = req.body;

    if (!email?.trim() || !EMAIL_RE.test(email.trim())) {
      return res.status(400).json({
        message: 'Please enter a valid email address',
      });
    }

    const subscriberEmail = email.trim();

    const sent = await sendGenericEmail({
      to: subscriberEmail,
      name: 'Traveler',
      subject: 'You have been unsubscribed from GhumDhim',
      title: 'Unsubscribed',
      text: `Hi!\n\nYou have been unsubscribed from GhumDhim newsletter updates.\n\n— The GhumDhim Team\nPlan. Explore. Experience Nepal.`,
      bodyHtml: `
        <p>Hi there,</p>
        <p>You have been unsubscribed from <strong>GhumDhim</strong> newsletter updates.</p>
        <p style="margin-top: 18px;">— The GhumDhim Team</p>
      `,
    });

    if (!sent) {
      return res.status(503).json({
        message: 'Could not process your request right now. Please try again later.',
      });
    }

    return res.json({
      message: 'You are unsubscribed from the newsletter.',
    });
  } catch (error) {
    console.error('Newsletter unsubscribe failed:', error.message);
    return res.status(500).json({
      message: 'Could not unsubscribe. Please try again.',
    });
  }
});

export default router;

