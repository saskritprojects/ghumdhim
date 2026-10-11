/** Rich detail overlays merged into destination seeds */

const GALLERY = [
  'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=900&q=80',
];

const DEFAULT_SEASONS = [
  { name: 'Spring', months: 'Mar – May', temp: '15–25°C', tone: 'best' },
  { name: 'Summer', months: 'Jun – Aug', temp: '20–30°C', tone: 'good' },
  { name: 'Autumn', months: 'Sep – Nov', temp: '12–22°C', tone: 'best' },
  { name: 'Winter', months: 'Dec – Feb', temp: '5–15°C', tone: 'cold' },
];

export const destinationDetails = {
  pokhara: {
    locationLabel: 'Kaski District, Gandaki Province, Nepal',
    about:
      'Pokhara is the gateway to the Annapurna region and one of Nepal’s most loved lakeside destinations. With Phewa Lake, mountain viewpoints, adventure sports and a relaxed café culture, it blends nature, adventure and rest in one place.',
    tags: ['Nature', 'Adventure', 'Family Friendly', 'Relaxation'],
    recommendedDays: '2–3 Days Recommended',
    temperature: '15–25°C · Best Season: Oct–Apr',
    population: 'Approximately 200,000',
    languages: 'Nepali, English, Newari',
    rating: 0,
    reviewCount: 0,
    gallery: [
      'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=900&q=80',
    ],
    whyVisit: [
      'Stunning Annapurna & Machhapuchhre views',
      'Peaceful Phewa Lake boating',
      'World-class paragliding',
      'Gateway to Annapurna treks',
      'Relaxed lakeside cafés & nightlife',
    ],
    seasons: [
      { name: 'Spring', months: 'Mar – May', temp: '15–25°C', tone: 'best' },
      { name: 'Summer', months: 'Jun – Aug', temp: '20–30°C', tone: 'good' },
      { name: 'Autumn', months: 'Sep – Nov', temp: '12–22°C', tone: 'best' },
      { name: 'Winter', months: 'Dec – Feb', temp: '5–15°C', tone: 'cold' },
    ],
    highlights: [
      {
        name: 'Paragliding',
        image:
          'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=700&q=80',
      },
      {
        name: 'Boating on Phewa',
        image:
          'https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=700&q=80',
      },
      {
        name: 'Peace Pagoda Hike',
        image:
          'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=700&q=80',
      },
      {
        name: 'Sarangkot Sunrise',
        image:
          'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=700&q=80',
      },
    ],
    mapQuery: 'Pokhara Lakeside Nepal',
  },
  kathmandu: {
    locationLabel: 'Kathmandu District, Bagmati Province, Nepal',
    about:
      'Kathmandu is Nepal’s vibrant capital — a living museum of temples, courtyards, street food and culture. From Durbar Squares to Boudhanath, it is the starting point for most Nepal journeys.',
    tags: ['Culture', 'Heritage', 'City', 'Food'],
    recommendedDays: '2–4 Days Recommended',
    temperature: '10–25°C · Best Season: Oct–Mar',
    population: 'Approximately 1.5 million',
    rating: 0,
    reviewCount: 0,
    whyVisit: [
      'UNESCO World Heritage sites',
      'Living Newari culture',
      'Incredible street food',
      'Gateway to the Himalayas',
    ],
    highlights: [
      {
        name: 'Durbar Square Walk',
        image:
          'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=700&q=80',
      },
      {
        name: 'Boudhanath Stupa',
        image:
          'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=700&q=80',
      },
      {
        name: 'Swayambhunath',
        image:
          'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=700&q=80',
      },
    ],
    mapQuery: 'Kathmandu Durbar Square',
  },
  chitwan: {
    locationLabel: 'Chitwan District, Bagmati Province, Nepal',
    about:
      'Chitwan National Park offers jungle safaris, canoe rides and Tharu culture in Nepal’s subtropical lowlands — perfect for wildlife lovers and families.',
    tags: ['Wildlife', 'Nature', 'Family Friendly'],
    recommendedDays: '2–3 Days Recommended',
    temperature: '15–32°C · Best Season: Oct–Mar',
    population: 'Approximately 580,000',
    rating: 0,
    reviewCount: 0,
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
    recommendedDays: '12–16 Days Recommended',
    temperature: '-10–15°C · Best Season: Mar–May & Sep–Nov',
    population: 'Sparse mountain villages',
    rating: 0,
    reviewCount: 0,
    gallery: [
      'https://images.unsplash.com/photo-1585409677983-0f6c41ca9c3b?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=900&q=80',
    ],
    whyVisit: [
      'Everest Base Camp trek',
      'Sherpa culture & monasteries',
      'Dramatic Himalayan scenery',
      'World-famous mountain trails',
    ],
    mapQuery: 'Everest Base Camp Nepal',
  },
};

export function withDefaults(place) {
  const extra = destinationDetails[place.slug] || {};
  const locationLabel =
    extra.locationLabel ||
    `${place.region} District, ${place.province} Province, Nepal`;

  const tags =
    extra.tags ||
    (place.popularFor || []).map((p) => p.split('&')[0].trim().split(' ')[0]);

  const gallery =
    extra.gallery?.length > 0
      ? extra.gallery
      : [place.image, ...GALLERY.filter((g) => g !== place.image)].slice(0, 7);

  return {
    ...place,
    locationLabel,
    about: extra.about || place.description || place.tagline,
    tags: tags.length ? tags : ['Nature', 'Explore'],
    recommendedDays: extra.recommendedDays || '2–4 Days Recommended',
    temperature:
      extra.temperature ||
      `Best Season: ${place.bestTime || 'Oct – Apr'}`,
    population: extra.population || 'Local communities & visitors',
    languages: extra.languages || 'Nepali, English',
    currency: extra.currency || 'NPR (Nepalese Rupee)',
    rating: place.rating ?? 0,
    reviewCount: place.reviewCount ?? 0,
    gallery,
    whyVisit:
      extra.whyVisit ||
      [
        `${place.tagline} experiences`,
        `Explore ${place.region} region`,
        `Best time: ${place.bestTime || 'year-round'}`,
        'Authentic local culture',
      ],
    seasons: extra.seasons?.length ? extra.seasons : DEFAULT_SEASONS,
    highlights:
      extra.highlights?.length > 0
        ? extra.highlights
        : [
            {
              name: 'Scenic Viewpoint',
              image: place.image,
            },
            {
              name: 'Local Culture',
              image: GALLERY[1],
            },
            {
              name: 'Nature Walk',
              image: GALLERY[2],
            },
          ],
    mapQuery: extra.mapQuery || `${place.name} Nepal`,
  };
}
