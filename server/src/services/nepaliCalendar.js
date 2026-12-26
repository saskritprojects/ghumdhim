import { existsSync, readFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '../data');
const SANKALP_DIR = join(DATA_DIR, 'sankalp-years');

const cache = new Map();
const TTL_MS = 24 * 60 * 60 * 1000;

export const JSON_YEAR_MIN = 2083;
export const JSON_YEAR_MAX = 2084;

const NP_DIGITS = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

const BS_MONTH_NAMES = [
  'Baisakh',
  'Jestha',
  'Ashadh',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
];

const WEEKDAY_INDEX = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

const MONTH_LENGTHS = JSON.parse(
  readFileSync(join(DATA_DIR, 'bsMonthLengths.json'), 'utf8')
);

/** BS 2000-01-01 = AD 1943-04-14 */
const BS_EPOCH = Date.UTC(1943, 3, 14);

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > TTL_MS) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value) {
  cache.set(key, { at: Date.now(), value });
}

function pad(n) {
  return String(n).padStart(2, '0');
}

function toInt(value, fallback = 0) {
  const n = Number.parseInt(String(value).replace(/[^\d-]/g, ''), 10);
  return Number.isFinite(n) ? n : fallback;
}

function npToInt(value, fallback = 0) {
  const mapped = String(value || '').replace(/[०-९]/g, (ch) => NP_DIGITS[ch] || ch);
  return toInt(mapped, fallback);
}

function isoDate(year, month, day) {
  if (!year || !month || !day) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
}

function yearDays(year) {
  const months = MONTH_LENGTHS[String(year)];
  if (!months) return 0;
  return months.reduce((s, d) => s + d, 0);
}

function monthDays(year, month) {
  const months = MONTH_LENGTHS[String(year)];
  return months?.[month - 1] || 0;
}

export function bsToAd({ year, month, day }) {
  const y = toInt(year);
  const m = toInt(month);
  const d = toInt(day);
  if (!MONTH_LENGTHS[String(y)] || m < 1 || m > 12 || d < 1) return null;
  let offset = 0;
  for (let yr = 2000; yr < y; yr += 1) offset += yearDays(yr);
  for (let mo = 1; mo < m; mo += 1) offset += monthDays(y, mo);
  offset += d - 1;
  const utc = new Date(BS_EPOCH + offset * 86400000);
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
    iso: isoDate(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate()),
  };
}

export function adToBs(date = new Date()) {
  const utc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  let days = Math.round((utc - BS_EPOCH) / 86400000);
  if (days < 0) return null;
  let year = 2000;
  while (MONTH_LENGTHS[String(year)] && days >= yearDays(year)) {
    days -= yearDays(year);
    year += 1;
  }
  if (!MONTH_LENGTHS[String(year)]) return null;
  let month = 1;
  while (days >= monthDays(year, month)) {
    days -= monthDays(year, month);
    month += 1;
  }
  return { year, month, day: days + 1 };
}

export function guessBsYearMonth(date = new Date()) {
  const bs = adToBs(date);
  let year;
  let month;
  if (bs) {
    year = bs.year;
    month = bs.month;
  } else {
    const y = date.getFullYear();
    const m = date.getMonth() + 1;
    const d = date.getDate();
    const afterNewYear = m > 4 || (m === 4 && d >= 13);
    year = afterNewYear ? y + 57 : y + 56;
    month = m === 4 && d < 13 ? 12 : afterNewYear ? m - 3 : m + 9;
  }
  if (year < JSON_YEAR_MIN) return { year: JSON_YEAR_MIN, month: 1 };
  if (year > JSON_YEAR_MAX) return { year: JSON_YEAR_MAX, month: 12 };
  return { year, month };
}

function cleanText(value) {
  return String(value || '')
    .replace(/\u00a0/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .trim();
}

function observanceItem(day, kind) {
  return {
    name: day.event || (day.holiday ? 'Holiday' : 'Special day'),
    kind,
    bsDate: day.bsDate,
    adDate: day.adDate,
    tithi: day.tithi,
    holiday: Boolean(day.holiday),
    specialDay: Boolean(day.specialDay),
    weekday: day.weekdayName || '',
  };
}

function listsFromDays(days) {
  const holidays = days
    .filter((d) => d.holiday)
    .map((d) => observanceItem(d, 'holiday'));
  const festivals = days
    .filter((d) => d.event && (d.holiday || !d.specialDay))
    .map((d) => observanceItem(d, 'festival'));
  const holiFest = days
    .filter((d) => d.event || d.holiday || d.specialDay)
    .map((d) => observanceItem(d, d.holiday ? 'holiday' : 'holifest'));
  return {
    holidays,
    festivals,
    holiFest,
    observances: holiFest,
  };
}

export function loadSankalpYear(year) {
  const y = toInt(year);
  if (y < JSON_YEAR_MIN || y > JSON_YEAR_MAX) return null;
  const key = `sankalp:${y}`;
  const cached = cacheGet(key);
  if (cached) return cached;
  const file = join(SANKALP_DIR, `${y}.json`);
  if (!existsSync(file)) return null;
  try {
    const json = JSON.parse(readFileSync(file, 'utf8'));
    cacheSet(key, json);
    return json;
  } catch {
    return null;
  }
}

export function loadSankalpMonth(year, month) {
  const yearJson = loadSankalpYear(year);
  if (!yearJson) return null;
  return yearJson[String(toInt(month))] || yearJson[toInt(month)] || null;
}

function isoFromUtc(date) {
  return isoDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

function correctAdDate(adDate, englishDay) {
  const target = toInt(englishDay);
  if (!adDate || !target) return adDate;
  const computed = new Date(`${adDate}T12:00:00Z`);
  if (Number.isNaN(computed.getTime())) return adDate;
  if (computed.getUTCDate() === target) return adDate;
  for (const delta of [-2, -1, 1, 2, 3]) {
    const next = new Date(computed);
    next.setUTCDate(next.getUTCDate() + delta);
    if (next.getUTCDate() === target) return isoFromUtc(next);
  }
  return adDate;
}

function extendMonthWithSankalp(base, monthJson) {
  if (!base?.days?.length || !monthJson) return base;
  const cells = Array.isArray(monthJson.days) ? monthJson.days : [];
  let maxDay = base.days.length;
  for (const cell of cells) {
    const np = npToInt(cell?.n);
    if (np > maxDay) maxDay = np;
  }
  if (maxDay <= base.days.length) return base;

  const days = [...base.days];
  let prevAd = days[days.length - 1]?.adDate;
  for (let d = days.length + 1; d <= maxDay; d += 1) {
    let adDate = null;
    if (prevAd) {
      const next = new Date(`${prevAd}T12:00:00Z`);
      next.setUTCDate(next.getUTCDate() + 1);
      adDate = isoFromUtc(next);
      prevAd = adDate;
    }
    days.push({
      bsDay: d,
      bsDate: isoDate(base.bsYear, base.bsMonth, d),
      adDate,
      englishDay: adDate ? Number(adDate.slice(8, 10)) : null,
      weekday: adDate ? new Date(`${adDate}T12:00:00Z`).getUTCDay() : 0,
      weekdayName: '',
      np: String(d),
      en: adDate ? String(Number(adDate.slice(8, 10))) : '',
      tithi: '',
      event: '',
      festival: '',
      holiFest: '',
      holiday: false,
      specialDay: false,
      raw: null,
    });
  }
  return { ...base, days };
}

export function mergeSankalpMonth(base, monthJson) {
  if (!base?.days?.length || !monthJson) return base;
  const cells = Array.isArray(monthJson.days) ? monthJson.days : [];
  const byNp = new Map();
  for (const cell of cells) {
    const np = npToInt(cell?.n);
    if (!np) continue;
    byNp.set(np, cell);
  }
  if (!byNp.size) return base;
  const days = base.days.map((day) => {
    const cell = byNp.get(day.bsDay);
    if (!cell) return day;
    const event = cleanText(cell.f);
    const tithi = cleanText(cell.t);
    const weekday = toInt(cell.d) ? (toInt(cell.d) - 1) % 7 : day.weekday;
    const weekdayName = Object.keys(WEEKDAY_INDEX).find(
      (k) => WEEKDAY_INDEX[k] === weekday
    ) || '';
    const englishDay = cleanText(cell.e) || String(day.englishDay || '');
    const adDate = correctAdDate(day.adDate, englishDay);
    return {
      ...day,
      adDate,
      englishDay: englishDay ? Number(englishDay) || day.englishDay : day.englishDay,
      np: String(npToInt(cell.n) || day.bsDay),
      en: englishDay,
      tithi,
      event,
      festival: event,
      holiFest: event,
      weekdayName,
      weekday,
      holiday: Boolean(cell.h),
      specialDay: false,
      marriage: false,
      bratabandha: false,
      raw: {
        d: cell.d ?? '',
        n: cell.n ?? '',
        e: cell.e ?? '',
        t: cell.t ?? '',
        f: cell.f ?? '',
        h: Boolean(cell.h),
      },
    };
  });
  const lists = listsFromDays(days);
  const holiFestNotes = Array.isArray(monthJson.holiFest)
    ? monthJson.holiFest.map(cleanText).filter(Boolean)
    : [];
  return {
    ...base,
    days,
    ...lists,
    holiFestNotes,
    marriage: Array.isArray(monthJson.marriage)
      ? monthJson.marriage.map(cleanText).filter(Boolean)
      : [],
    bratabandha: Array.isArray(monthJson.bratabandha)
      ? monthJson.bratabandha.map(cleanText).filter(Boolean)
      : [],
    metadata: {
      ...(base.metadata || {}),
      ...(monthJson.metadata || {}),
      hasJson: true,
      jsonYears: { min: JSON_YEAR_MIN, max: JSON_YEAR_MAX },
    },
    source: 'json',
    dataset: 'sankalp',
  };
}

export async function fetchCalendarYear(year) {
  return loadSankalpYear(year);
}

export async function getBsMonth({ year, month }) {
  const base = localMonth({ year, month });
  const sankalp = loadSankalpMonth(base.bsYear, base.bsMonth);
  if (sankalp) return mergeSankalpMonth(extendMonthWithSankalp(base, sankalp), sankalp);
  return base;
}

function localMonth({ year, month }) {
  const y = toInt(year);
  const m = toInt(month);
  const count = monthDays(y, m);
  if (!count) {
    const err = new Error('year and month required');
    err.status = 400;
    throw err;
  }
  const days = [];
  for (let d = 1; d <= count; d += 1) {
    const ad = bsToAd({ year: y, month: m, day: d });
    const weekday = ad ? new Date(`${ad.iso}T12:00:00`).getDay() : 0;
    days.push({
      bsDay: d,
      bsDate: isoDate(y, m, d),
      adDate: ad?.iso || null,
      englishDay: ad?.day || null,
      weekday,
      weekdayName: '',
      np: String(d),
      en: ad?.day ? String(ad.day) : '',
      tithi: '',
      event: '',
      festival: '',
      holiFest: '',
      holiday: false,
      specialDay: false,
      raw: null,
    });
  }
  return {
    bsYear: y,
    bsMonth: m,
    bsMonthName: BS_MONTH_NAMES[m - 1] || `Month ${m}`,
    metadata: {
      jsonYears: { min: JSON_YEAR_MIN, max: JSON_YEAR_MAX },
      hasJson: y >= JSON_YEAR_MIN && y <= JSON_YEAR_MAX,
    },
    days,
    holidays: [],
    festivals: [],
    observances: [],
    holiFest: [],
    source: 'local',
  };
}

export async function convertDate({ year, month, day }) {
  const local = bsToAd({ year, month, day });
  return {
    local,
    data: local
      ? {
          year: local.year,
          month: local.month,
          day: local.day,
          date: local.iso,
        }
      : null,
  };
}

export async function getBsDay({ year, month, day }) {
  const y = toInt(year);
  const m = toInt(month);
  const d = toInt(day);
  const monthData = await getBsMonth({ year: y, month: m });
  const local = monthData.days.find((item) => item.bsDay === d) || null;
  return { ...(local || {}), source: monthData.source };
}

export async function getMonthForAdDate(date = new Date()) {
  const guess = guessBsYearMonth(date);
  return getBsMonth(guess);
}

export { BS_MONTH_NAMES };
