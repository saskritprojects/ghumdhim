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

export function kycPathForRole(role) {
  if (role === 'hotel') return '/hotel/kyc'
  if (role === 'guide') return '/guide/kyc'
  if (role === 'activity') return '/provider/kyc'
  return dashboardPathForRole(role)
}

export const ROLE_LABELS = {
  tourist: 'Tourist',
  hotel: 'Hotel Owner',
  guide: 'Tour Guide',
  activity: 'Activity Provider',
  admin: 'Admin',
}

export const CONSOLE_LABELS = {
  tourist: 'Tourist Console',
  hotel: 'Hotel Console',
  guide: 'Guide Console',
  activity: 'Activity Console',
  admin: 'Admin Console',
}

export function consoleLabelForRole(role) {
  return CONSOLE_LABELS[role] || 'Dashboard'
}
