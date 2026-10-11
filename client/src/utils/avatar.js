import { resolveApiUrl } from './api'

export function initialsAvatar(name = 'User') {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(
    name
  )}&background=4caf50&color=fff&size=256`
}

export function resolveAvatarUrl(avatar, name = 'User') {
  const value = String(avatar || '').trim()
  if (!value) return initialsAvatar(name)
  if (value.startsWith('/uploads/')) return resolveApiUrl(value)
  return value
}

export function isExternalAvatar(url) {
  const value = String(url || '').trim()
  return (
    value.startsWith('http') &&
    (value.includes('googleusercontent.com') ||
      value.includes('ggpht.com') ||
      value.includes('google.com'))
  )
}
