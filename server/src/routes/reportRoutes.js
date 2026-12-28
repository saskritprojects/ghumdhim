import { Router } from 'express';
import Report from '../models/Report.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import { requireAuth, loadUser } from '../utils/auth.js';
import { sanitizeUploadUrls } from '../utils/ticketHelpers.js';
import { notifyAdmins } from '../utils/adminNotify.js';

const router = Router();

router.get('/mine', requireAuth, loadUser, async (req, res) => {
  try {
    const items = await Report.find({ reporter: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const hotelIds = [];
    const guideIds = [];
    const activityIds = [];
    for (const r of items) {
      if (r.targetType === 'hotel') hotelIds.push(r.targetId);
      else if (r.targetType === 'guide') guideIds.push(r.targetId);
      else if (r.targetType === 'activity') activityIds.push(r.targetId);
    }

    const [hotels, guides, activities] = await Promise.all([
      hotelIds.length
        ? Hotel.find({ _id: { $in: hotelIds } }).select('name slug image').lean()
        : [],
      guideIds.length
        ? Guide.find({ _id: { $in: guideIds } }).select('name slug image').lean()
        : [],
      activityIds.length
        ? Activity.find({ _id: { $in: activityIds } }).select('name slug image').lean()
        : [],
    ]);

    const byKey = new Map();
    for (const h of hotels) {
      byKey.set(`hotel:${String(h._id)}`, {
        name: h.name,
        slug: h.slug,
        image: h.image || '',
        href: h.slug ? `/hotels/${h.slug}` : '',
      });
    }
    for (const g of guides) {
      byKey.set(`guide:${String(g._id)}`, {
        name: g.name,
        slug: g.slug,
        image: g.image || '',
        href: g.slug ? `/guides/${g.slug}` : '',
      });
    }
    for (const a of activities) {
      byKey.set(`activity:${String(a._id)}`, {
        name: a.name,
        slug: a.slug,
        image: a.image || '',
        href: a.slug ? `/activities/${a.slug}` : '',
      });
    }

    const enriched = items.map((r) => ({
      ...r,
      target: byKey.get(`${r.targetType}:${String(r.targetId)}`) || null,
    }));

    res.json({ items: enriched });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load reports' });
  }
});

router.post('/', requireAuth, loadUser, async (req, res) => {
  try {
    const { targetType, targetId, reason, details, images } = req.body;
    if (!['hotel', 'guide', 'activity'].includes(targetType)) {
      return res.status(400).json({ message: 'Invalid report target type' });
    }
    if (!targetId || !reason?.trim()) {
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
