import { apiFetch } from './api'

/** Wishlist UI is for guests (login prompt) and tourists only. */
export function canUseWishlist(role) {
  return !role || role === 'tourist'
}

/** Add an item to the tourist wishlist. Returns { ok, message }. */
export async function addToWishlist({ token, itemType, itemId, isAuthenticated, role }) {
  if (!isAuthenticated) {
    return { ok: false, message: 'Log in to save items' }
  }
  if (role && role !== 'tourist') {
    return { ok: false, message: 'Wishlist is for tourist accounts' }
  }
  if (!itemId || !/^[a-f\d]{24}$/i.test(String(itemId))) {
    return { ok: false, message: 'This item cannot be saved yet' }
  }
  const { ok, data } = await apiFetch('/api/wishlist', {
    method: 'POST',
    token,
    body: { itemType, itemId },
  })
  return {
    ok,
    message: ok
      ? data?.message || 'Saved to wishlist'
      : data?.message || 'Could not save',
  }
}
