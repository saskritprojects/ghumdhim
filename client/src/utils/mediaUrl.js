import { resolveApiUrl } from './api'

/** Resolve catalog image paths, including uploaded `/uploads/...` files. */
export function resolveMediaUrl(value) {
  const src = String(value || '').trim()
  if (!src) return ''
  if (src.startsWith('/uploads/')) return resolveApiUrl(src)
  return src
}
