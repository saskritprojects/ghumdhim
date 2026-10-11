import MONTH_LENGTHS from '../data/bsMonthLengths.json'

export const BS_MONTH_NAMES = [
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
]

export const JSON_YEAR_MIN = 2083
export const JSON_YEAR_MAX = 2084

const BS_EPOCH = Date.UTC(1943, 3, 14)

function pad(n) {
  return String(n).padStart(2, '0')
}

function isoDate(year, month, day) {
  return `${year}-${pad(month)}-${pad(day)}`
}

function yearDays(year) {
  const months = MONTH_LENGTHS[String(year)]
  if (!months) return 0
  return months.reduce((s, d) => s + d, 0)
}

function monthDays(year, month) {
  return MONTH_LENGTHS[String(year)]?.[month - 1] || 0
}

export function bsToAd(year, month, day) {
  const y = Number(year)
  const m = Number(month)
  const d = Number(day)
  if (!MONTH_LENGTHS[String(y)] || m < 1 || m > 12 || d < 1) return null
  let offset = 0
  for (let yr = 2000; yr < y; yr += 1) offset += yearDays(yr)
  for (let mo = 1; mo < m; mo += 1) offset += monthDays(y, mo)
  offset += d - 1
  const utc = new Date(BS_EPOCH + offset * 86400000)
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
    iso: isoDate(
      utc.getUTCFullYear(),
      utc.getUTCMonth() + 1,
      utc.getUTCDate()
    ),
  }
}

export function adToBs(date = new Date()) {
  const utc = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  let days = Math.round((utc - BS_EPOCH) / 86400000)
  if (days < 0) return null
  let year = 2000
  while (MONTH_LENGTHS[String(year)] && days >= yearDays(year)) {
    days -= yearDays(year)
    year += 1
  }
  if (!MONTH_LENGTHS[String(year)]) return null
  let month = 1
  while (days >= monthDays(year, month)) {
    days -= monthDays(year, month)
    month += 1
  }
  return { year, month, day: days + 1 }
}

export function buildBsMonth(year, month) {
  const y = Number(year)
  const m = Number(month)
  const count = monthDays(y, m)
  if (!count) return null
  const days = []
  for (let d = 1; d <= count; d += 1) {
    const ad = bsToAd(y, m, d)
    days.push({
      bsDay: d,
      bsDate: isoDate(y, m, d),
      adDate: ad?.iso || null,
      englishDay: ad?.day || null,
      weekday: ad ? new Date(`${ad.iso}T12:00:00`).getDay() : 0,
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
    })
  }
  return {
    bsYear: y,
    bsMonth: m,
    bsMonthName: BS_MONTH_NAMES[m - 1] || `Month ${m}`,
    days,
    holidays: [],
    festivals: [],
    observances: [],
    holiFest: [],
    source: 'local',
  }
}
