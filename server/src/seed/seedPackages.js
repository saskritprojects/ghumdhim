import Package from '../models/Package.js';

const packages = [
  {
    slug: 'pokhara-getaway',
    name: 'Pokhara Getaway',
    destination: 'Pokhara',
    location: 'Phewa Lake · Sarangkot · World Peace Pagoda',
    description:
      'A relaxed lakeside escape with sunrise viewpoints, boating, and local cafés.',
    image:
      'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=900&q=80',
    tripType: 'Nature & Scenic',
    badge: 'Bestseller',
    difficulty: 'Easy',
    durationLabel: '3 Days / 2 Nights',
    durationDays: 3,
    price: 12500,
    rating: 0,
    reviewCount: 0,
    isPopular: true,
  },
  {
    slug: 'everest-base-camp-trek',
    name: 'Everest Base Camp Trek',
    destination: 'Everest Region',
    location: 'Lukla · Namche · Gorak Shep · EBC',
    description:
      'Iconic Himalayan trek to the foot of the world’s highest peak with expert guides.',
    image:
      'https://images.unsplash.com/photo-1585409677983-0f6c41ca9c3b?auto=format&fit=crop&w=900&q=80',
    tripType: 'Adventure',
    badge: 'Adventure',
    difficulty: 'Challenging',
    durationLabel: '14 Days / 13 Nights',
    durationDays: 14,
    price: 95000,
    rating: 0,
    reviewCount: 0,
    isPopular: true,
  },
  {
    slug: 'kathmandu-heritage-circuit',
    name: 'Kathmandu Heritage Circuit',
    destination: 'Kathmandu',
    location: 'Durbar Squares · Boudhanath · Swayambhu',
    description:
      'Discover living heritage, temples, and Newari culture across the valley.',
    image:
      'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=900&q=80',
    tripType: 'Cultural',
    badge: 'Popular',
    difficulty: 'Easy',
    durationLabel: '4 Days / 3 Nights',
    durationDays: 4,
    price: 18500,
    rating: 0,
    reviewCount: 0,
    isPopular: true,
  },
  {
    slug: 'annapurna-circuit-highlights',
    name: 'Annapurna Circuit Highlights',
    destination: 'Annapurna',
    location: 'Manang · Thorong La · Muktinath',
    description:
      'Condensed Annapurna adventure with dramatic passes and mountain villages.',
    image:
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=900&q=80',
    tripType: 'Adventure',
    badge: 'Adventure',
    difficulty: 'Challenging',
    durationLabel: '12 Days / 11 Nights',
    durationDays: 12,
    price: 78000,
    rating: 0,
    reviewCount: 0,
    isPopular: true,
  },
  {
    slug: 'chitwan-jungle-escape',
    name: 'Chitwan Jungle Escape',
    destination: 'Chitwan',
    location: 'Chitwan National Park · Sauraha',
    description:
      'Wildlife safaris, canoe rides, and Tharu culture in Nepal’s lowland jungle.',
    image:
      'https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=900&q=80',
    tripType: 'Family Friendly',
    badge: 'Popular',
    difficulty: 'Easy',
    durationLabel: '3 Days / 2 Nights',
    durationDays: 3,
    price: 16000,
    rating: 0,
    reviewCount: 0,
    isPopular: true,
  },
  {
    slug: 'lumbini-spiritual-retreat',
    name: 'Lumbini Spiritual Retreat',
    destination: 'Lumbini',
    location: 'Maya Devi Temple · Monastery Zone',
    description:
      'Peaceful pilgrimage to Buddha’s birthplace with meditation and temple visits.',
    image:
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=900&q=80',
    tripType: 'Cultural',
    badge: 'Cultural',
    difficulty: 'Easy',
    durationLabel: '2 Days / 1 Night',
    durationDays: 2,
    price: 9500,
    rating: 0,
    reviewCount: 0,
    isPopular: false,
  },
  {
    slug: 'nagarkot-sunrise-retreat',
    name: 'Nagarkot Sunrise Retreat',
    destination: 'Nagarkot',
    location: 'Nagarkot View Tower · Hiking Trails',
    description:
      'Quiet hill escape with Himalayan sunrise views and easy nature walks.',
    image:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80',
    tripType: 'Nature & Scenic',
    badge: 'Scenic',
    difficulty: 'Easy',
    durationLabel: '2 Days / 1 Night',
    durationDays: 2,
    price: 11000,
    rating: 0,
    reviewCount: 0,
    isPopular: true,
  },
  {
    slug: 'luxury-himalayan-honeymoon',
    name: 'Luxury Himalayan Honeymoon',
    destination: 'Pokhara',
    location: 'Lakeside Resort · Sarangkot · Spa',
    description:
      'Romantic lakeside luxury with private transfers, spa time, and candlelit dinners.',
    image:
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80',
    tripType: 'Honeymoon',
    badge: 'Luxury',
    difficulty: 'Easy',
    durationLabel: '5 Days / 4 Nights',
    durationDays: 5,
    price: 65000,
    rating: 0,
    reviewCount: 0,
    isPopular: true,
  },
  {
    slug: 'mustang-upper-discovery',
    name: 'Upper Mustang Discovery',
    destination: 'Mustang',
    location: 'Jomsom · Lo Manthang · Kagbeni',
    description:
      'Explore the forbidden kingdom’s desert landscapes and ancient Tibetan culture.',
    image:
      'https://images.unsplash.com/photo-1486870591958-9b9d0d1dda99?auto=format&fit=crop&w=900&q=80',
    tripType: 'Adventure',
    badge: 'Adventure',
    difficulty: 'Moderate',
    durationLabel: '10 Days / 9 Nights',
    durationDays: 10,
    price: 125000,
    rating: 0,
    reviewCount: 0,
    isPopular: false,
  },
  {
    slug: 'bandipur-village-stay',
    name: 'Bandipur Village Stay',
    destination: 'Bandipur',
    location: 'Old Bazaar · Tundikhel · Siddha Cave',
    description:
      'Charming hill-town immersion with heritage streets and panoramic ridge walks.',
    image:
      'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=900&q=80',
    tripType: 'Cultural',
    badge: 'Scenic',
    difficulty: 'Easy',
    durationLabel: '3 Days / 2 Nights',
    durationDays: 3,
    price: 14000,
    rating: 0,
    reviewCount: 0,
    isPopular: false,
  },
  {
    slug: 'family-nepal-highlights',
    name: 'Family Nepal Highlights',
    destination: 'Kathmandu',
    location: 'Kathmandu · Pokhara · Chitwan',
    description:
      'Kid-friendly circuit covering culture, lakeside fun, and gentle wildlife experiences.',
    image:
      'https://images.unsplash.com/photo-1528183429752-a97d0bf99b5a?auto=format&fit=crop&w=900&q=80',
    tripType: 'Family Friendly',
    badge: 'Popular',
    difficulty: 'Easy',
    durationLabel: '8 Days / 7 Nights',
    durationDays: 8,
    price: 48000,
    rating: 0,
    reviewCount: 0,
    isPopular: true,
  },
  {
    slug: 'langtang-valley-trek',
    name: 'Langtang Valley Trek',
    destination: 'Langtang',
    location: 'Syabrubesi · Kyanjin Gompa',
    description:
      'Scenic valley trek close to Kathmandu with glaciers, cheese factories, and peaks.',
    image:
      'https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=900&q=80',
    tripType: 'Adventure',
    badge: 'Adventure',
    difficulty: 'Moderate',
    durationLabel: '7 Days / 6 Nights',
    durationDays: 7,
    price: 42000,
    rating: 0,
    reviewCount: 0,
    isPopular: true,
  },
];

export const CATALOG_PACKAGE_SLUGS = packages.map((pkg) => pkg.slug);

export async function seedPackages() {
  for (const pkg of packages) {
    const { listingStatus, ...catalogFields } = pkg;
    await Package.updateOne(
      { slug: pkg.slug },
      {
        $set: catalogFields,
        $setOnInsert: { listingStatus: 'approved' },
      },
      { upsert: true }
    );
  }
  return Package.countDocuments();
}
