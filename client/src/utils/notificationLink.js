import { DASHBOARD_PATHS, dashboardPathForRole } from './roles'

const DASHBOARD_PREFIXES = Object.values(DASHBOARD_PATHS)

/** Dashboard section each notification type belongs to. */
const TYPE_SECTIONS = {
  booking: 'bookings',
  reschedule: 'bookings',
  refund: 'bookings',
  chat: 'chat',
  support: 'support',
  offer: 'offers',
}

/** Sections that actually exist inside each role's dashboard. */
const SECTIONS_BY_ROLE = {
  tourist: ['bookings', 'chat', 'support', 'notifications'],
  hotel: ['bookings', 'offers', 'chat', 'support', 'notifications'],
  guide: ['bookings', 'chat', 'support', 'notifications'],
  activity: ['bookings', 'chat', 'support', 'notifications'],
  admin: ['bookings', 'hotel-offers', 'support', 'notifications'],
}

function dashboardPrefixOf(link) {
  return (
    DASHBOARD_PREFIXES.find(
      (base) => link === base || link.startsWith(`${base}/`)
    ) || null
  )
}

/**
 * Split `/chat?conversation=id` (or nested paths) into path + query so role
 * section checks don't treat `chat?conversation=…` as the section name.
 */
function splitPathQuery(value) {
  const raw = String(value || '')
  const q = raw.indexOf('?')
  if (q === -1) return { path: raw, query: '' }
  return { path: raw.slice(0, q), query: raw.slice(q) }
}

/**
 * Where a notification should take the signed-in user. Links saved against a
 * different role's dashboard are rewritten to the reader's own, and a target is
 * derived from the notification type when the server saved no link.
 */
export function notificationLink(notification, role) {
  const dash = dashboardPathForRole(role)
  const stored = String(notification?.link || '').trim()
  const announcementId =
    notification?.meta?.announcementId ||
    (stored.startsWith('/announcements/') ? stored.slice('/announcements/'.length) : '')

  if (notification?.type === 'announcement') {
    if (role === 'admin') return '/admin/announcements'
    return announcementId
      ? `${dash}/announcements/${announcementId}`
      : `${dash}/announcements`
  }

  if (stored.startsWith('http')) return stored

  if (stored === '/announcements' || stored.startsWith('/announcements/')) {
    if (role === 'admin') return '/admin/announcements'
    const id = stored.startsWith('/announcements/')
      ? stored.slice('/announcements/'.length)
      : ''
    return id ? `${dash}/announcements/${id}` : `${dash}/announcements`
  }

  if (stored.startsWith('/')) {
    const prefix = dashboardPrefixOf(stored)
    if (!prefix) return stored
    if (prefix === dash) return stored

    const rest = stored.slice(prefix.length).replace(/^\//, '')
    const { path, query } = splitPathQuery(rest)
    const section = path.split('/')[0]
    if (section && SECTIONS_BY_ROLE[role]?.includes(section)) {
      return `${dash}/${path}${query}`
    }
    return dash
  }

  const section = TYPE_SECTIONS[notification?.type]
  if (notification?.type === 'offer' && role === 'admin') {
    return `${dash}/hotel-offers`
  }
  if (section && SECTIONS_BY_ROLE[role]?.includes(section)) {
    return `${dash}/${section}`
  }

  return `${dash}/notifications`
}
