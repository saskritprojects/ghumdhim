/**
 * Upcoming Nepal holidays from the bundled BS calendar JSON.
 * Dates and countdowns are computed from the official calendar.
 * Gemini only translates names and writes short travel notes.
 */
import {
  generateGeminiJson,
  isGeminiConfigured,
} from './ai/geminiClient.js';
import {
  getBsMonth,
  guessBsYearMonth,
  JSON_YEAR_MAX,
} from './nepaliCalendar.js';

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const cache = new Map();

const MAJOR_RE =
  /दशैं|दशै|तिहार|छठ|होली|शिवरात्रि|बुद्ध|ल्होसार|ल्होछार|होछार|क्रिसमस|माघे|जनै|गाईजात्रा|तीज|इन्द्रजात्रा|फूलपाती|विजया|भाइटीका|यमरी|सहिद/i;

const ENGLISH_NAMES = [
  [/यमरी/, 'Yomari Punhi'],
  [/क्रिसमस/, 'Christmas Day'],
  [/तमुल्होछार|तमु ल्हो/, 'Tamu Lhosar'],
  [/तोल ल्होसार/, 'Tol Lhosar'],
  [/सोनाम ल्होसार/, 'Sonam Lhosar'],
  [/ग्याल्पो ल्होसार/, 'Gyalpo Lhosar'],
  [/माघे संक्रान्ति|माघी/, 'Maghe Sankranti'],
  [/सहिद दिवस/, "Martyrs' Day"],
  [/महाशिवरात्रि/, 'Maha Shivaratri'],
  [/होली|फागु/, 'Holi'],
  [/दशैं|दशै|विजया दशमी/, 'Dashain'],
  [/तिहार|भाइटीका/, 'Tihar'],
  [/छठ/, 'Chhath Parva'],
  [/बुद्ध जयन्ती/, 'Buddha Jayanti'],
];

function englishName(nepaliName) {
  const hit = ENGLISH_NAMES.find(([re]) => re.test(String(nepaliName || '')));
  return hit?.[1] || nepaliName;
}

const IMAGE_RULES = [
  {
    re: /दशैं|दशै|dashain/i,
    image:
      'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=700&q=80',
  },
  {
    re: /तिहार|tihar|दीपावली|भाइटीका/i,
    image:
      'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=700&q=80',
  },
  {
    re: /छठ|chhath/i,
    image:
      'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=700&q=80',
  },
  {
    re: /होली|holi/i,
    image:
      'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=700&q=80',
  },
  {
    re: /क्रिसमस|christmas/i,
    image:
      'https://images.unsplash.com/photo-1482192505345-5655af888cc4?auto=format&fit=crop&w=700&q=80',
  },
];

const DEFAULT_IMAGE =
  'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=700&q=80';

function kathmanduTodayIso(date = new Date()) {
  return date.toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' });
}

function daysBetween(fromIso, toIso) {
  const a = new Date(`${fromIso}T00:00:00Z`);
  const b = new Date(`${toIso}T00:00:00Z`);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

function addBsMonth(year, month, offset) {
  let y = year;
  let m = month + offset;
  while (m > 12) {
    m -= 12;
    y += 1;
  }
  return { year: y, month: m };
}

function formatAdRange(startIso, endIso) {
  const start = new Date(`${startIso}T12:00:00Z`);
  const end = new Date(`${endIso}T12:00:00Z`);
  const opts = { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' };
  if (startIso === endIso) return start.toLocaleDateString('en-US', opts);
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const startLabel = start.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: sameYear ? undefined : 'numeric',
    timeZone: 'UTC',
  });
  const endLabel = end.toLocaleDateString('en-US', opts);
  return `${startLabel} – ${endLabel}`;
}

function pickImage(name) {
  const hit = IMAGE_RULES.find((rule) => rule.re.test(name));
  return hit?.image || DEFAULT_IMAGE;
}

function isMajor(name) {
  return MAJOR_RE.test(String(name || ''));
}

function qualifies(day) {
  const event = String(day?.event || '').trim();
  if (!event) return false;
  if (day.holiday) return true;
  return isMajor(event);
}

async function loadWindowDays(todayIso) {
  const start = guessBsYearMonth(new Date(`${todayIso}T12:00:00Z`));
  const days = [];
  for (let i = 0; i < 5; i += 1) {
    const ym = addBsMonth(start.year, start.month, i);
    if (ym.year > JSON_YEAR_MAX) break;
    const month = await getBsMonth(ym);
    for (const day of month.days || []) {
      if (day.adDate && day.adDate >= todayIso) days.push(day);
    }
  }
  days.sort((a, b) => String(a.adDate).localeCompare(String(b.adDate)));
  return days;
}

function groupHolidays(days, todayIso, limit) {
  const qualifying = days.filter(qualifies);
  const groups = [];
  for (const day of qualifying) {
    const last = groups[groups.length - 1];
    const consecutive =
      last &&
      daysBetween(last.endAd, day.adDate) === 1 &&
      String(day.event || '').trim() === String(last.nepaliName || '').trim();
    if (consecutive) {
      last.days.push(day);
      last.endAd = day.adDate;
      last.endBs = day.bsDate;
    } else {
      groups.push({
        days: [day],
        startAd: day.adDate,
        endAd: day.adDate,
        startBs: day.bsDate,
        endBs: day.bsDate,
        nepaliName: day.event,
      });
    }
    if (groups.length >= limit * 2) break;
  }

  return groups.slice(0, limit).map((group, index) => {
    const daysCount = group.days.length;
    const daysLeft = Math.max(0, daysBetween(todayIso, group.startAd));
    const major = group.days.some((d) => isMajor(d.event) || d.holiday);
    const longWeekend = daysCount >= 3;
    return {
      id: `holiday-${group.startAd}-${index}`,
      name: englishName(group.nepaliName),
      nepaliName: group.nepaliName,
      dateRangeAd: formatAdRange(group.startAd, group.endAd),
      dateRangeBs:
        group.startBs === group.endBs
          ? group.startBs
          : `${group.startBs} – ${group.endBs}`,
      startAd: group.startAd,
      endAd: group.endAd,
      daysCount,
      daysLeft,
      category: major ? 'major' : 'observance',
      isLongWeekend: longWeekend,
      tag: group.days.some((d) => d.holiday) ? 'Public Holiday' : 'Festival',
      badgeText: longWeekend
        ? `${daysCount}-Day Holiday`
        : daysCount > 1
          ? `${daysCount}-Day Festival`
          : 'Public Holiday',
      badgeColor: longWeekend ? '#2f6b4f' : major ? '#d97706' : '#2563eb',
      description: `${englishName(group.nepaliName)} is listed on the official Nepal calendar for ${formatAdRange(group.startAd, group.endAd)}.`,
      topDestinations: '',
      image: pickImage(group.nepaliName),
      planLink: `/plan?festival=${encodeURIComponent(group.nepaliName)}`,
      tithi: group.days[0]?.tithi || '',
      source: 'nepali-json',
    };
  });
}

async function enrichWithAi(holidays) {
  if (!isGeminiConfigured() || !holidays.length) {
    return { holidays, provider: 'calendar' };
  }
  try {
    const { data, model } = await generateGeminiJson({
      system:
        'You help tourists understand Nepal holidays. Translate names into standard English (Tamu Lhosar, Tol Lhosar, and Sonam Lhosar are different festivals). Write one factual travel sentence and suggest real Nepal destinations. Do not change ids, dates, or invent extra holidays. Return strict JSON only.',
      user: JSON.stringify({
        holidays: holidays.map((h) => ({
          id: h.id,
          nepaliName: h.nepaliName,
          dateRangeAd: h.dateRangeAd,
          dateRangeBs: h.dateRangeBs,
          daysCount: h.daysCount,
        })),
        outputSchema: {
          holidays: [
            {
              id: 'same id',
              name: 'English name',
              description: 'max 180 characters',
              topDestinations: '2-4 Nepal places',
            },
          ],
        },
      }),
      temperature: 0.3,
      maxOutputTokens: 1200,
    });

    const rows = Array.isArray(data?.holidays) ? data.holidays : [];
    const byId = new Map(rows.map((row) => [String(row.id), row]));
    return {
      holidays: holidays.map((holiday, index) => {
        const extra = byId.get(String(holiday.id)) || rows[index];
        if (!extra) return holiday;
        const aiName = String(extra.name || '').trim();
        const aiDescription = String(extra.description || '').trim();
        return {
          ...holiday,
          name: aiName || holiday.name,
          description: aiDescription || holiday.description,
          topDestinations:
            String(extra.topDestinations || holiday.topDestinations).trim() ||
            holiday.topDestinations,
        };
      }),
      provider: 'gemini',
      model,
    };
  } catch (error) {
    console.warn('Holiday AI enrichment skipped:', error.message);
    return { holidays, provider: 'calendar' };
  }
}

export async function getUpcomingHolidays({ limit = 6 } = {}) {
  const todayIso = kathmanduTodayIso();
  const cacheKey = `${todayIso}:${limit}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  const days = await loadWindowDays(todayIso);
  const grouped = groupHolidays(days, todayIso, Math.max(1, Math.min(12, limit)));
  const enriched = await enrichWithAi(grouped);
  const bsToday = days.find((d) => d.adDate === todayIso);
  const payload = {
    today: todayIso,
    bsYear: bsToday?.bsDate ? Number(String(bsToday.bsDate).slice(0, 4)) : null,
    holidays: enriched.holidays,
    source: 'nepali-json',
    adviceProvider: enriched.provider,
    adviceModel: enriched.model || null,
  };
  cache.set(cacheKey, { at: Date.now(), value: payload });
  return payload;
}
