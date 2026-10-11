const STORAGE_KEY = 'ghumdhim_listing_views'
/** Another listing of the same type must hit this many opens to unlock the section. */
export const FREQUENT_VISIT_THRESHOLD = 3
const MAX_ITEMS_PER_TYPE = 40

const EMPTY = Object.freeze([])

function readStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeStore(store) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store))
  } catch {
    /* quota / private mode */
  }
}

function itemKey(item) {
  return String(item?.id || item?._id || item?.slug || '').trim()
}

/**
 * @param {'hotel'|'destination'|'guide'|'activity'} type
 * @returns {Array<{id:string,slug?:string,name?:string,image?:string,destination?:string,category?:string,specialization?:string,price?:number,count:number,viewedAt:string}>}
 */
export function getListingViews(type) {
  const list = readStore()[type]
  return Array.isArray(list) ? list : EMPTY
}

/**
 * Record a detail-page open. Safe to call repeatedly for the same listing.
 */
export function recordListingView(type, item) {
  const key = itemKey(item)
  if (!type || !key) return

  const store = readStore()
  const list = Array.isArray(store[type]) ? [...store[type]] : []
  const idx = list.findIndex(
    (row) =>
      String(row.id) === key ||
      (item.slug && String(row.slug) === String(item.slug))
  )

  const base = {
    id: String(item.id || item._id || key),
    slug: item.slug || '',
    name: item.name || '',
    image: item.image || '',
    destination: item.destination || '',
    category: item.category || '',
    specialization: item.specialization || '',
    price: Number(item.price || item.pricePerNight || item.dailyRate || 0) || 0,
    count: 1,
    viewedAt: new Date().toISOString(),
  }

  if (idx >= 0) {
    const prev = list[idx]
    list[idx] = {
      ...prev,
      ...base,
      count: Number(prev.count || 0) + 1,
      viewedAt: base.viewedAt,
    }
  } else {
    list.unshift(base)
  }

  list.sort((a, b) => Number(b.count || 0) - Number(a.count || 0))
  store[type] = list.slice(0, MAX_ITEMS_PER_TYPE)
  writeStore(store)
}

function isSameListing(row, current) {
  if (!row || !current) return false
  const curId = String(current._id || current.id || '')
  const curSlug = String(current.slug || current.id || '')
  if (curId && String(row.id) === curId) return true
  if (curSlug && (String(row.slug) === curSlug || String(row.id) === curSlug)) {
    return true
  }
  return false
}

/**
 * True when the user has opened some *other* listing of this type many times.
 */
export function hasFrequentOtherVisits(type, current) {
  return getListingViews(type).some(
    (row) =>
      !isSameListing(row, current) &&
      Number(row.count || 0) >= FREQUENT_VISIT_THRESHOLD
  )
}

/**
 * Most-visited other listings, for copy / prefs.
 */
export function getFrequentOthers(type, current, limit = 3) {
  return getListingViews(type)
    .filter(
      (row) =>
        !isSameListing(row, current) &&
        Number(row.count || 0) >= FREQUENT_VISIT_THRESHOLD
    )
    .slice(0, limit)
}

/**
 * Derive recommend prefs from visit history + optional seed from the open page.
 */
export function buildPrefsFromViews(type, current, seed = {}) {
  const views = getListingViews(type).filter((row) => !isSameListing(row, current))
  const top = views.slice(0, 5)

  const destCounts = new Map()
  for (const row of top) {
    const d = String(row.destination || '').trim()
    if (!d) continue
    destCounts.set(d, (destCounts.get(d) || 0) + Number(row.count || 1))
  }
  let topDestination = seed.destination || ''
  let best = 0
  for (const [name, n] of destCounts) {
    if (n > best) {
      best = n
      topDestination = name
    }
  }

  const prices = top.map((r) => Number(r.price || 0)).filter((n) => n > 0)
  const avgPrice = prices.length
    ? prices.reduce((a, b) => a + b, 0) / prices.length
    : 0

  const categories = [
    ...new Set(
      top
        .map((r) => String(r.category || r.specialization || '').trim())
        .filter(Boolean)
    ),
  ]

  const month =
    seed.month || new Date().toLocaleString('en-US', { month: 'long' })

  if (type === 'hotel') {
    return {
      budget: String(
        seed.budget ||
          Math.max(15000, Math.round(avgPrice * 5) || 50000)
      ),
      destination: topDestination || seed.destination || '',
      month,
      travelStyle: seed.travelStyle || 'balanced',
    }
  }

  if (type === 'guide') {
    return {
      budget: String(
        seed.budget ||
          Math.max(20000, Math.round(avgPrice * 5) || 35000)
      ),
      month,
      days: String(seed.days || 5),
      specialization: categories[0] || seed.specialization || '',
      interests: (categories.length ? categories : seed.interests || []).join(
        ','
      ),
    }
  }

  if (type === 'activity') {
    return {
      budget: String(
        seed.budget ||
          Math.max(15000, Math.round(avgPrice * 4) || 25000)
      ),
      destination: topDestination || seed.destination || '',
      category: categories[0] || seed.category || '',
      days: String(seed.days || 3),
    }
  }

  // destination
  return {
    budget: Number(seed.budget) || Math.max(25000, Math.round(avgPrice * 6) || 40000),
    days: Number(seed.days) || 5,
    month,
    travellers: Number(seed.travellers) || 2,
    interests: categories.length ? categories : seed.interests || [],
    travelStyle: seed.travelStyle || 'balanced',
    startingLocation: seed.startingLocation || '',
  }
}
