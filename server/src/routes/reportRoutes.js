import { Router } from 'express';
import Report from '../models/Report.js';
import { requireAuth, loadUser } from '../utils/auth.js';
import { sanitizeUploadUrls } from '../utils/ticketHelpers.js';
import { notifyAdmins } from '../utils/adminNotify.js';

const router = Router();

router.post('/', requireAuth, loadUser, async (req, res) => {
  try {
    const { targetType, targetId, reason, details, images } = req.body;
    if (!targetType || !targetId || !reason?.trim()) {
      return res.status(400).json({ message: 'targetType, targetId, reason required' });
    }
    const report = await Report.create({
      reporter: req.user._id,
      targetType,
      targetId,
      reason: reason.trim(),
      details: details || '',
      images: sanitizeUploadUrls(images),
    });
    await notifyAdmins({
      title: 'New report',
      message: reason.trim(),
      type: 'system',
      link: '/admin/reports',
    });
    res.status(201).json({ message: 'Report submitted', report });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Report failed' });
  }
});

export default router;
