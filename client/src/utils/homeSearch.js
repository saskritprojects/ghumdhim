const CATEGORY_INTEREST = {
  Nature: 'Nature & Scenic Views',
  Trekking: 'Trekking',
  Adventure: 'Adventure',
  Culture: 'Culture & Heritage',
  Wildlife: 'Wildlife',
}

const CATEGORY_SPECIALIZATION = {
  Nature: 'Wildlife',
  Trekking: 'Trekking',
  Adventure: 'Adventure',
  Culture: 'Cultural',
  Wildlife: 'Wildlife',
}

const CATEGORY_TRIP_TYPE = {
  Nature: 'Nature & Scenic',
  Trekking: 'Adventure',
  Adventure: 'Adventure',
  Culture: 'Cultural',
  Wildlife: 'Nature & Scenic',
}

/** Map home search budget bands to NPR caps used by listing APIs. */
export function budgetToNprMax(budget, customBudgetNpr) {
  if (customBudgetNpr != null && String(customBudgetNpr).trim() !== '') {
    const n = Number(customBudgetNpr)
    if (Number.isFinite(n) && n > 0) return Math.round(n)
  }
  switch (budget) {
    case 'Under NPR 8,000':
    case 'Under $500':
      return 8000
    case 'NPR 8,000 – 15,000':
    case '$500 – $1000':
      return 15000
    case 'NPR 15,000 – 35,000':
    case '$1000 – $2000':
      return 35000
    case 'NPR 35,000+':
    case '$2000+':
      return null
    default:
      return null
  }
}

export function monthFromDate(dateStr) {
  if (!dateStr) return null
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return null
  return String(d.getMonth() + 1)
}

/** Serialize travelers count; strips trailing + and keeps exact integers. */
export function normalizeCount(value, fallback = null) {
  if (value == null || value === '') return fallback
  const cleaned = String(value).trim().replace(/\+$/, '')
  const n = Number(cleaned)
  if (!Number.isFinite(n) || n <= 0) return fallback
  return String(Math.round(n))
}

/**
 * Duration may be a bucket (1-3, 4-7, 8-14, 15+) or an exact day count.
 */
export function normalizeDurationParam(value) {
  if (value == null || value === '') return ''
  const raw = String(value).trim()
  if (['1-3', '4-7', '8-14', '15+'].includes(raw)) return raw
  const n = Number(raw.replace(/\+$/, ''))
  if (!Number.isFinite(n) || n <= 0) return ''
  return String(Math.round(n))
}

export function buildHomeSearchPath(
  tab,
  {
    location = '',
    category = '',
    budget = '',
    customBudgetNpr,
    when = '',
    travelers = '2',
  } = {}
) {
  const q = location.trim()
  const maxBudget = budgetToNprMax(budget, customBudgetNpr)
  const month = monthFromDate(when)
  const travelerCount = normalizeCount(travelers, '2')
  const params = new URLSearchParams()

  switch (tab) {
    case 'destinations': {
      if (q) params.set('q', q)
      if (category && CATEGORY_INTEREST[category]) {
        params.set('interest', CATEGORY_INTEREST[category])
      }
      if (maxBudget) params.set('maxBudget', String(maxBudget))
      if (month) params.set('month', month)
      return `/destinations${params.toString() ? `?${params}` : ''}`
    }
    case 'hotels': {
      if (q) params.set('q', q)
      if (when) params.set('availableFrom', when)
      if (maxBudget) params.set('maxPrice', String(maxBudget))
      if (travelerCount) params.set('guests', travelerCount)
      return `/hotels${params.toString() ? `?${params}` : ''}`
    }
    case 'guides': {
      if (q) params.set('q', q)
      if (category && CATEGORY_SPECIALIZATION[category]) {
        params.set('specialization', CATEGORY_SPECIALIZATION[category])
      }
      if (maxBudget) params.set('maxPrice', String(maxBudget))
      return `/guides${params.toString() ? `?${params}` : ''}`
    }
    case 'activities': {
      if (q) params.set('q', q)
      if (category) params.set('category', category)
      if (maxBudget) params.set('maxPrice', String(maxBudget))
      return `/activities${params.toString() ? `?${params}` : ''}`
    }
    case 'packages': {
      if (q) params.set('destination', q)
      if (category && CATEGORY_TRIP_TYPE[category]) {
        params.set('tripType', CATEGORY_TRIP_TYPE[category])
      }
      if (travelerCount) params.set('travelers', travelerCount)
      if (maxBudget) params.set('maxPrice', String(maxBudget * 3))
      return `/packages${params.toString() ? `?${params}` : ''}`
    }
    default:
      return '/destinations'
  }
}

export function formatNpr(amount) {
  const n = Number(amount) || 0
  return `NPR ${n.toLocaleString()}`
}
