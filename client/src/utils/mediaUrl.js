import { resolveApiUrl } from './api'

const DEFAULT_MIN_WIDTH = 1920
const DEFAULT_MIN_QUALITY = 85

/**
 * Upgrade Unsplash image URLs that request small widths/low quality so
 * existing database URLs render sharply on cards and full-bleed heroes.
 */
function upgradeRemoteImageQuality(src, width = DEFAULT_MIN_WIDTH, quality = DEFAULT_MIN_QUALITY) {
  try {
    const url = new URL(src)
    if (url.hostname !== 'images.unsplash.com') return src
    const currentWidth = Number(url.searchParams.get('w'))
    if (!Number.isFinite(currentWidth) || currentWidth < width) {
      url.searchParams.set('w', String(width))
    }
    const currentQuality = Number(url.searchParams.get('q'))
    if (!Number.isFinite(currentQuality) || currentQuality < quality) {
      url.searchParams.set('q', String(quality))
    }
    if (!url.searchParams.has('auto')) {
      url.searchParams.set('auto', 'format')
    }
    return url.toString()
  } catch {
    return src
  }
}

/** Resolve catalog image paths, including uploaded `/uploads/...` files. */
export function resolveMediaUrl(value, { width = DEFAULT_MIN_WIDTH, quality = DEFAULT_MIN_QUALITY } = {}) {
  const src = String(value || '').trim()
  if (!src) return ''
  if (src.startsWith('/uploads/')) return resolveApiUrl(src)
  return upgradeRemoteImageQuality(src, width, quality)
}
