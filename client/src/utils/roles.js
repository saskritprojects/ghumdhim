export const PUBLIC_ROLES = ['tourist', 'hotel', 'guide', 'activity']
export const PROVIDER_ROLES = ['hotel', 'guide', 'activity']
export const ALL_ROLES = [...PUBLIC_ROLES, 'admin']

export const DASHBOARD_PATHS = {
  tourist: '/tourist',
  hotel: '/hotel',
  guide: '/guide',
  activity: '/provider',
  admin: '/admin',
}

export function isProviderRole(role) {
  return PROVIDER_ROLES.includes(role)
}

export function dashboardPathForRole(role) {
  return DASHBOARD_PATHS[role] || '/'
}

export const ROLE_LABELS = {
  tourist: 'Tourist',
  hotel: 'Hotel Owner',
  guide: 'Tour Guide',
  activity: 'Activity Provider',
  admin: 'Admin',
}
