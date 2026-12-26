export const ACTIVITY_CATEGORIES = [
  'Adventure',
  'Outdoor',
  'Culture',
  'Wellness',
  'Water Activities',
  'Wildlife',
  'Food & Drink',
  'Photography',
  'Family Friendly',
];

export function inferActivityCategory(name = '', category = '') {
  const current = String(category || '').trim();
  if (ACTIVITY_CATEGORIES.includes(current)) return current;
  const hay = String(name || '').toLowerCase();
  if (/heritage|temple|durbar|culture|museum|monastery|newari|walk/.test(hay)) {
    return 'Culture';
  }
  if (/safari|wildlife|jungle|bird/.test(hay)) return 'Wildlife';
  if (/raft|kayak|canoe|boating|water/.test(hay)) return 'Water Activities';
  if (/yoga|spa|wellness|meditation/.test(hay)) return 'Wellness';
  if (/food|cook|cuisine|dinner|taste/.test(hay)) return 'Food & Drink';
  if (/photo/.test(hay)) return 'Photography';
  if (/family|kids|child/.test(hay)) return 'Family Friendly';
  if (/para|bungee|trek|climb|zipline|adventure/.test(hay)) return 'Adventure';
  return 'Outdoor';
}
