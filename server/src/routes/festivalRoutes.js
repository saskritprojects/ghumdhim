import { Router } from 'express';
import Festival from '../models/Festival.js';
import { requireAuth, loadUser, requireRole } from '../utils/auth.js';
import { getBsMonth, guessBsYearMonth } from '../services/nepaliCalendar.js';

const router = Router();

function holidayToItem(h, i) {
  const start = h.adDate ? new Date(`${h.adDate}T00:00:00`) : null;
  return {
    _id: `np-cal-${h.adDate || i}-${h.name}`,
    id: `np-cal-${h.adDate || i}`,
    name: h.name,
    startDate: start,
    endDate: start,
    description: h.tithi ? `Tithi: ${h.tithi}` : 'Nepali calendar observance',
    type: h.holiday ? 'festival' : 'event',
    source: 'nepali-json',
    bsDate: h.bsDate,
    adDate: h.adDate,
  };
}

router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.destination) filter.destination = req.query.destination;
    if (req.query.from || req.query.to) {
      filter.startDate = {};
      if (req.query.from) filter.startDate.$gte = new Date(req.query.from);
      if (req.query.to) filter.startDate.$lte = new Date(req.query.to);
    }
    const items = await Festival.find(filter)
      .populate('destination', 'name slug')
      .sort({ startDate: 1 })
      .lean();

    let extra = [];
    try {
      const from = req.query.from ? new Date(req.query.from) : new Date();
      const guess = guessBsYearMonth(from);
      const month = await getBsMonth(guess);
      extra = (month.observances || month.holidays || [])
        .filter((h) => h.name)
        .map(holidayToItem)
        .filter((h) => {
          if (!h.startDate) return true;
          if (req.query.from && h.startDate < new Date(req.query.from)) {
            return false;
          }
          if (req.query.to && h.startDate > new Date(req.query.to)) {
            return false;
          }
          return true;
        });
    } catch {
      extra = [];
    }

    const seen = new Set(items.map((i) => String(i.name).toLowerCase()));
    const merged = [
      ...items,
      ...extra.filter((h) => !seen.has(String(h.name).toLowerCase())),
    ].sort((a, b) => new Date(a.startDate || 0) - new Date(b.startDate || 0));

    res.json({ items: merged });
  } catch {
    res.status(500).json({ message: 'Could not load festivals' });
  }
});

router.post('/', requireAuth, loadUser, requireRole('admin'), async (req, res) => {
  try {
    const item = await Festival.create(req.body);
    res.status(201).json({ item });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Create failed' });
  }
});

router.delete(
  '/:id',
  requireAuth,
  loadUser,
  requireRole('admin'),
  async (req, res) => {
    try {
      await Festival.deleteOne({ _id: req.params.id });
      res.json({ message: 'Deleted' });
    } catch {
      res.status(500).json({ message: 'Delete failed' });
    }
  }
);

export default router;
