import { Router } from 'express';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { requireAuth, loadUser } from '../utils/auth.js';
import { countSidebar, SIDEBAR_SEEN_TYPES } from '../services/sidebarCounts.js';
import { emitSidebar } from '../utils/realtime.js';

const router = Router();

router.use(requireAuth, loadUser);

router.get('/', async (req, res) => {
  try {
    const items = await Notification.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const unread = await Notification.countDocuments({
      user: req.user._id,
      isRead: false,
    });
    res.json({ items, unread, unreadCount: unread });
  } catch (error) {
    res.status(500).json({ message: 'Could not load notifications' });
  }
});

router.get('/sidebar', async (req, res) => {
  try {
    res.json({ counts: await countSidebar(req.user) });
  } catch {
    res.status(500).json({ message: 'Could not load sidebar counts' });
  }
});

router.post('/sidebar/seen', async (req, res) => {
  try {
    const section = String(req.body?.section || '').trim();
    if (section === 'payments') {
      if (req.user.role !== 'tourist') {
        return res.json({ counts: await countSidebar(req.user) });
      }
      const tourist = await User.findById(req.user._id);
      if (!tourist) return res.status(404).json({ message: 'User not found' });
      tourist.sidebarSeen = {
        ...(tourist.sidebarSeen?.toObject?.() || tourist.sidebarSeen || {}),
        payments: new Date(),
      };
      await tourist.save();
      const counts = await countSidebar(tourist);
      emitSidebar(tourist._id, { section: 'payments' });
      return res.json({ counts });
    }
    const types = SIDEBAR_SEEN_TYPES[section];
    if (!types) {
      return res.status(400).json({ message: 'Unknown sidebar section' });
    }
    if (req.user.role !== 'tourist' && section === 'bookings') {
      return res.json({ counts: await countSidebar(req.user) });
    }
    await Notification.updateMany(
      { user: req.user._id, isRead: false, type: { $in: types } },
      { isRead: true }
    );
    const counts = await countSidebar(req.user);
    emitSidebar(req.user._id, { section });
    res.json({ counts });
  } catch {
    res.status(500).json({ message: 'Could not update sidebar counts' });
  }
});

router.patch('/:id/read', async (req, res) => {
  try {
    const item = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { isRead: true },
      { new: true }
    );
    if (!item) return res.status(404).json({ message: 'Not found' });
    emitSidebar(req.user._id, { type: item.type });
    res.json({ item });
  } catch {
    res.status(500).json({ message: 'Could not update notification' });
  }
});

router.post('/read-all', async (req, res) => {
  try {
    await Notification.updateMany(
      { user: req.user._id, isRead: false },
      { isRead: true }
    );
    emitSidebar(req.user._id, { type: 'system' });
    res.json({ message: 'All notifications marked read' });
  } catch {
    res.status(500).json({ message: 'Could not update notifications' });
  }
});

export default router;
