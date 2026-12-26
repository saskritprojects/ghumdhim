import { Router } from 'express';
import Announcement from '../models/Announcement.js';
import { requireAuth, loadUser } from '../utils/auth.js';

const router = Router();
router.use(requireAuth, loadUser);

function audienceFilter(role) {
  return {
    status: 'active',
    $or: [{ roles: { $size: 0 } }, { roles: role }],
  };
}

router.get('/', async (req, res) => {
  try {
    const items = await Announcement.find(audienceFilter(req.user.role))
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({ items });
  } catch {
    res.status(500).json({ message: 'Could not load announcements' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const item = await Announcement.findOne({
      _id: req.params.id,
      ...audienceFilter(req.user.role),
    }).lean();
    if (!item) return res.status(404).json({ message: 'Announcement not found' });
    res.json({ announcement: item });
  } catch {
    res.status(500).json({ message: 'Could not load announcement' });
  }
});

export default router;
