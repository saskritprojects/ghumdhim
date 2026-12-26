/** Dashboard-created listings use hotel-<ownerSuffix>-<time> slugs. */
export const AUTO_HOTEL_SLUG_RE = /^hotel-[a-f\d]{6}-/i;

export function isAutoHotelSlug(slug) {
  return AUTO_HOTEL_SLUG_RE.test(String(slug || ''));
}
