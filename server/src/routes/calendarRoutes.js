import { Router } from 'express';
import {
  convertDate,
  getBsDay,
  getBsMonth,
  getMonthForAdDate,
  guessBsYearMonth,
  fetchCalendarYear,
  BS_MONTH_NAMES,
  JSON_YEAR_MIN,
  JSON_YEAR_MAX,
} from '../services/nepaliCalendar.js';
import { getUpcomingHolidays } from '../services/upcomingHolidays.js';

const router = Router();

function handle(err, res) {
  const status = err.status && err.status >= 400 ? err.status : 500;
  res.status(status).json({
    message: err.message || 'Nepali calendar unavailable',
    source: 'json',
  });
}

router.get('/today', async (_req, res) => {
  try {
    const guess = guessBsYearMonth(new Date());
    const month = await getBsMonth(guess);
    const todayIso = new Date().toISOString().slice(0, 10);
    const day =
      month.days.find((d) => d.adDate === todayIso) ||
      month.days.find((d) => d.bsDay === new Date().getDate()) ||
      null;
    res.json({ guess, month: { ...month, days: undefined }, today: day });
  } catch (err) {
    handle(err, res);
  }
});

router.get('/month', async (req, res) => {
  try {
    const year = req.query.year;
    const month = req.query.month;
    const data =
      year && month
        ? await getBsMonth({ year, month })
        : await getMonthForAdDate(new Date());
    res.json(data);
  } catch (err) {
    handle(err, res);
  }
});

router.get('/day', async (req, res) => {
  try {
    const { year, month, day } = req.query;
    if (!year || !month || !day) {
      return res.status(400).json({ message: 'year, month and day required' });
    }
    const data = await getBsDay({ year, month, day });
    res.json(data);
  } catch (err) {
    handle(err, res);
  }
});

router.get('/upcoming', async (req, res) => {
  try {
    const limit = Number(req.query.limit) || 6;
    const data = await getUpcomingHolidays({ limit });
    res.json(data);
  } catch (err) {
    handle(err, res);
  }
});

router.get('/holidays', async (req, res) => {
  try {
    const year = req.query.year;
    const month = req.query.month;
    const data =
      year && month
        ? await getBsMonth({ year, month })
        : await getMonthForAdDate(new Date());
    res.json({
      bsYear: data.bsYear,
      bsMonth: data.bsMonth,
      bsMonthName: data.bsMonthName,
      holidays: data.holidays,
      festivals: data.festivals,
      observances: data.observances || data.holiFest || data.holidays,
      holiFest: data.holiFest,
      marriage: data.marriage || [],
      bratabandha: data.bratabandha || [],
      source: data.source,
    });
  } catch (err) {
    handle(err, res);
  }
});

router.get('/convert', async (req, res) => {
  try {
    const { year, month, day } = req.query;
    if (!year || !month || !day) {
      return res.status(400).json({ message: 'year, month and day required' });
    }
    const data = await convertDate({ year, month, day });
    res.json({ data });
  } catch (err) {
    handle(err, res);
  }
});

router.get('/year/:year', async (req, res) => {
  try {
    const year = Number(req.params.year);
    const data = await fetchCalendarYear(year);
    if (!data) {
      return res.status(404).json({
        message: `No Nepali calendar JSON for BS ${year} (available ${JSON_YEAR_MIN}–${JSON_YEAR_MAX}).`,
        year,
        jsonYears: { min: JSON_YEAR_MIN, max: JSON_YEAR_MAX },
      });
    }
    res.json({ year, source: 'json', data });
  } catch (err) {
    handle(err, res);
  }
});

router.get('/meta', (_req, res) => {
  res.json({
    months: BS_MONTH_NAMES,
    source: 'json',
    jsonYears: { min: JSON_YEAR_MIN, max: JSON_YEAR_MAX },
  });
});

export default router;
