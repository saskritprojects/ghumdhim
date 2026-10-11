import { Router } from 'express';
import Notification from '../models/Notification.js';
import { requireAuth, loadUser } from '../utils/auth.js';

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

router.patch('/:id/read', async (req, res) => {
  try {
    const item = await Notification.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { isRead: true },
      { new: true }
    );
    if (!item) return res.status(404).json({ message: 'Not found' });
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
    res.json({ message: 'All notifications marked read' });
  } catch {
    res.status(500).json({ message: 'Could not update notifications' });
  }
});

export default router;
