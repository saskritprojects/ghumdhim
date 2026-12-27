import { Router } from 'express';
import Contact from '../models/Contact.js';
import { sendContactEmails } from '../utils/mailer.js';
import { notifyAdmins } from '../utils/adminNotify.js';

const router = Router();

router.post('/', async (req, res) => {
  try {
    const { name, email, subject, category, message } = req.body;

    if (!name || !email || !subject || !category || !message) {
      return res.status(400).json({
        message: 'Name, email, subject, category and message are required.',
      });
    }

    const contact = await Contact.create({
      name,
      email,
      subject,
      category,
      message,
    });

    await sendContactEmails({
      name,
      email,
      subject,
      category,
      message,
    });

    await notifyAdmins({
      title: 'New contact message',
      message: `${name}: ${subject}`,
      type: 'system',
      link: '/admin/contacts',
    });

    res.status(201).json({
      message: 'Message sent successfully. A confirmation email is on the way.',
      id: contact._id,
    });
  } catch (error) {
    console.error('Contact submit failed:', error.message);
    res.status(500).json({
      message: 'Could not send your message. Please try again later.',
      error: error.message,
    });
  }
});

export default router;
