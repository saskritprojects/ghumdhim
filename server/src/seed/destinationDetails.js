/** Destination seed overlays — listing copy only, no invented numbers. */

export const destinationDetails = {
  pokhara: {
    locationLabel: 'Kaski District, Gandaki Province, Nepal',
    about:
      'Pokhara is the gateway to the Annapurna region and one of Nepal’s most loved lakeside destinations. With Phewa Lake, mountain viewpoints, adventure sports and a relaxed café culture, it blends nature, adventure and rest in one place.',
    tags: ['Nature', 'Adventure', 'Family Friendly', 'Relaxation'],
    whyVisit: [
      'Stunning Annapurna & Machhapuchhre views',
      'Peaceful Phewa Lake boating',
      'World-class paragliding',
      'Gateway to Annapurna treks',
      'Relaxed lakeside cafés & nightlife',
    ],
    mapQuery: 'Pokhara Lakeside Nepal',
  },
  kathmandu: {
    locationLabel: 'Kathmandu District, Bagmati Province, Nepal',
    about:
      'Kathmandu is Nepal’s vibrant capital — a living museum of temples, courtyards, street food and culture. From Durbar Squares to Boudhanath, it is the starting point for most Nepal journeys.',
    tags: ['Culture', 'Heritage', 'City', 'Food'],
    whyVisit: [
      'UNESCO World Heritage sites',
      'Living Newari culture',
      'Incredible street food',
      'Gateway to the Himalayas',
    ],
    mapQuery: 'Kathmandu Durbar Square',
  },
  chitwan: {
    locationLabel: 'Chitwan District, Bagmati Province, Nepal',
    about:
      'Chitwan National Park offers jungle safaris, canoe rides and Tharu culture in Nepal’s subtropical lowlands — perfect for wildlife lovers and families.',
    tags: ['Wildlife', 'Nature', 'Family Friendly'],
    whyVisit: [
      'Spot one-horned rhinos',
      'Jungle safari & canoe rides',
      'Birdwatching paradise',
      'Tharu cultural experiences',
    ],
    mapQuery: 'Chitwan National Park Sauraha',
  },
  everest: {
    locationLabel: 'Solukhumbu District, Koshi Province, Nepal',
    about:
      'The Everest Region is home to iconic trekking routes, Sherpa culture and the world’s highest peak. Trails lead through alpine villages toward Everest Base Camp.',
    tags: ['Adventure', 'Trekking', 'Mountains'],
    whyVisit: [
      'Everest Base Camp trek',
      'Sherpa culture & monasteries',
      'Dramatic Himalayan scenery',
      'World-famous mountain trails',
    ],
    mapQuery: 'Everest Base Camp Nepal',
  },
  rara: { mapQuery: 'Rara Lake Nepal' },
  lumbini: { mapQuery: 'Lumbini Nepal' },
  bandipur: { mapQuery: 'Bandipur Nepal' },
  annapurna: { mapQuery: 'Annapurna Base Camp Nepal' },
  ilam: { mapQuery: 'Ilam Nepal' },
  mustang: { mapQuery: 'Lo Manthang Nepal' },
  bhaktapur: { mapQuery: 'Bhaktapur Durbar Square Nepal' },
  nagarkot: { mapQuery: 'Nagarkot Nepal' },
  gokyo: { mapQuery: 'Gokyo Nepal' },
  janakpur: { mapQuery: 'Janakpur Nepal' },
  tansen: { mapQuery: 'Tansen Palpa Nepal' },
  shivapuri: { mapQuery: 'Shivapuri Nagarjun National Park Nepal' },
};

export function withDefaults(place) {
  const extra = destinationDetails[place.slug] || {};
  const locationLabel =
    place.locationLabel ||
    extra.locationLabel ||
    [place.region, place.province].filter(Boolean).join(', ') ||
    place.name;

  const tags = (place.tags || []).length
    ? place.tags
    : extra.tags?.length
      ? extra.tags
      : place.popularFor || [];

  const gallery = [...new Set([place.image, ...(place.gallery || [])].filter(Boolean))];

  return {
    ...place,
    locationLabel,
    about: place.about || place.description || extra.about || place.tagline || '',
    tags,
    recommendedDays: place.recommendedDays || '',
    temperature: '',
    population: '',
    languages: place.languages || '',
    currency: place.currency || 'NPR (Nepalese Rupee)',
    rating: 0,
    reviewCount: 0,
    gallery,
    whyVisit: (place.whyVisit || []).length ? place.whyVisit : extra.whyVisit || [],
    seasons: [],
    highlights: Array.isArray(place.highlights) ? place.highlights : [],
    mapQuery: place.mapQuery || extra.mapQuery || `${place.name} Nepal`,
  };
}
