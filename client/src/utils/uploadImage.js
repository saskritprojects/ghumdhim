import { resolveApiUrl } from './api'

export async function uploadImageFile(file, token) {
  const form = new FormData()
  form.append('image', file)

  const res = await fetch(resolveApiUrl('/api/uploads/image'), {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: form,
  })

  const data = await res.json()
  if (!res.ok) {
    throw new Error(data.message || 'Could not upload image')
  }
  return data
}
