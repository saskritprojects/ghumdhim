export function reviewCountOf(item) {
  return Math.max(0, Number(item?.reviewCount) || 0)
}

export function hasPublicRating(item) {
  return reviewCountOf(item) > 0 && Number(item?.rating) > 0
}

export function publicRatingLabel(item, { digits = 1 } = {}) {
  if (!hasPublicRating(item)) return 'No reviews yet'
  return Number(item.rating).toFixed(digits)
}
