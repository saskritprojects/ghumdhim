import { resolveApiUrl } from './api'

export function initialsAvatar(name = 'User') {
  const words = String(name || 'User')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  const initials =
    words.length >= 2
      ? `${words[0][0]}${words[words.length - 1][0]}`
      : (words[0] || 'U').slice(0, 2)
  const safe = initials.toUpperCase().replace(/[^A-Z0-9]/g, '') || 'U'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect width="128" height="128" fill="#123834"/><text x="50%" y="50%" dy="0.35em" text-anchor="middle" fill="#ffffff" font-family="system-ui,-apple-system,sans-serif" font-size="48" font-weight="700">${safe}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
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
