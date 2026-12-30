export const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

export function resolveApiUrl(path) {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  if (!API_BASE_URL) return path
  const normalized = path.startsWith('/') ? path : `/${path}`
  return `${API_BASE_URL}${normalized}`
}

/**
 * Thin fetch helper for authenticated API calls.
 * Returns { ok, status, data } and never throws on HTTP errors.
 */
export async function apiFetch(path, { method = 'GET', body, token, cache = 'no-store' } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  try {
    const res = await fetch(resolveApiUrl(path), {
      method,
      headers,
      cache,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })

    let data = null
    const text = await res.text()
    if (text) {
      try {
        data = JSON.parse(text)
      } catch {
        data = {
          message: /^\s*</.test(text)
            ? 'Request failed'
            : text.slice(0, 180) || 'Request failed',
        }
      }
    }

    return { ok: res.ok, status: res.status, data }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: { message: err.message || 'Network error' },
    }
  }
}

export async function downloadAuthenticatedFile(path, { token, filename }) {
  const res = await fetch(resolveApiUrl(path), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) {
    let message = 'Could not download file'
    try {
      const data = await res.json()
      message = data?.message || message
    } catch {
      // Keep the generic message for a non-JSON error response.
    }
    throw new Error(message)
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename || 'download'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
