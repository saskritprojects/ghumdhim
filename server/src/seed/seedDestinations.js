import Destination from '../models/Destination.js';
import { withDefaults } from './destinationDetails.js';

const destinations = [
  {
    slug: 'pokhara',
    name: 'Pokhara',
    tagline: 'Natural Beauty',
    category: 'popular',
    region: 'Kaski',
    province: 'Gandaki',
    popularFor: ['Nature & Scenic Views', 'Adventure'],
    bestTime: 'Sep – Nov',
    elevation: '2,700 ft',
    isPopular: true,
    image:
      'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=800&q=80',
    description:
      'Lakeside city with Himalayan views, boating, paragliding and peaceful cafés.',
  },
  {
    slug: 'kathmandu',
    name: 'Kathmandu',
    tagline: 'Cultural Heritage',
    category: 'cultural',
    region: 'Kathmandu',
    province: 'Bagmati',
    popularFor: ['Culture & Heritage'],
    bestTime: 'Oct – Mar',
    elevation: '4,593 ft',
    isPopular: true,
    image:
      'https://images.unsplash.com/photo-1605649487212-47bdab064df7?auto=format&fit=crop&w=800&q=80',
    description:
      'Nepal’s capital filled with temples, courtyards, markets and living heritage.',
  },
  {
    slug: 'everest',
    name: 'Everest Region',
    tagline: 'Adventure Trek',
    category: 'adventure',
    region: 'Solukhumbu',
    province: 'Koshi',
    popularFor: ['Adventure', 'Trekking'],
    bestTime: 'Mar – May',
    elevation: '17,598 ft',
    isPopular: true,
    image:
      'https://images.unsplash.com/photo-1585409677983-0f6c41ca9c3b?auto=format&fit=crop&w=800&q=80',
    description:
      'Iconic Himalayan trails toward Everest Base Camp and high alpine villages.',
  },
  {
    slug: 'chitwan',
    name: 'Chitwan',
    tagline: 'Wildlife Safari',
    category: 'wildlife',
    region: 'Chitwan',
    province: 'Bagmati',
    popularFor: ['Wildlife', 'Nature & Scenic Views'],
    bestTime: 'Oct – Mar',
    elevation: '500 ft',
    isPopular: true,
    image:
      'https://images.unsplash.com/photo-1516426122078-c23e76319801?auto=format&fit=crop&w=800&q=80',
    description:
      'National park famous for jungle safaris, rhinos, birds and river canoeing.',
  },
  {
    slug: 'rara',
    name: 'Rara Lake',
    tagline: 'Hidden Paradise',
    category: 'nature',
    region: 'Mugu',
    province: 'Karnali',
    popularFor: ['Nature & Scenic Views'],
    bestTime: 'Apr – Oct',
    elevation: '9,800 ft',
    isPopular: true,
    image:
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?auto=format&fit=crop&w=800&q=80',
    description:
      'Remote alpine lake surrounded by forests, silence and mountain reflections.',
  },
  {
    slug: 'lumbini',
    name: 'Lumbini',
    tagline: 'Birthplace of Buddha',
    category: 'cultural',
    region: 'Rupandehi',
    province: 'Lumbini',
    popularFor: ['Culture & Heritage'],
    bestTime: 'Oct – Mar',
    elevation: '492 ft',
    isPopular: false,
    image:
      'https://images.unsplash.com/photo-1548013146-72479768bada?auto=format&fit=crop&w=800&q=80',
    description:
      'Sacred pilgrimage site with monasteries, peace parks and spiritual calm.',
  },
  {
    slug: 'bandipur',
    name: 'Bandipur',
    tagline: 'Hillside Heritage',
    category: 'cultural',
    region: 'Tanahun',
    province: 'Gandaki',
    popularFor: ['Culture & Heritage', 'Nature & Scenic Views'],
    bestTime: 'Sep – Apr',
    elevation: '3,400 ft',
    isPopular: false,
    image:
      'https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=800&q=80',
    description:
      'Charming Newari hill town with ridge views, cafés and heritage streets.',
  },
  {
    slug: 'annapurna',
    name: 'Annapurna Region',
    tagline: 'Trekking Paradise',
    category: 'adventure',
    region: 'Kaski',
    province: 'Gandaki',
    popularFor: ['Adventure', 'Trekking', 'Nature & Scenic Views'],
    bestTime: 'Mar – May',
    elevation: '13,550 ft',
    isPopular: true,
    image:
      'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80',
    description:
      'World-class treks with alpine villages, rhododendrons and Annapurna views.',
  },
  {
    slug: 'ilam',
    name: 'Ilam',
    tagline: 'Tea Gardens',
    category: 'nature',
    region: 'Ilam',
    province: 'Koshi',
    popularFor: ['Nature & Scenic Views'],
    bestTime: 'Mar – May',
    elevation: '5,400 ft',
    isPopular: false,
    image:
      'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=800&q=80',
    description:
      'Rolling tea estates, misty hills and quiet eastern Nepal countryside.',
  },
  {
    slug: 'mustang',
    name: 'Upper Mustang',
    tagline: 'Hidden Kingdom',
    category: 'adventure',
    region: 'Mustang',
    province: 'Gandaki',
    popularFor: ['Adventure', 'Culture & Heritage'],
    bestTime: 'Jun – Sep',
    elevation: '12,600 ft',
    isPopular: false,
    image:
      'https://images.unsplash.com/photo-1454496522488-7a8e488e8606?auto=format&fit=crop&w=800&q=80',
    description:
      'Ancient Tibetan-influenced landscapes, caves, monasteries and desert cliffs.',
  },
  {
    slug: 'bhaktapur',
    name: 'Bhaktapur',
    tagline: 'Living Museum',
    category: 'cultural',
    region: 'Bhaktapur',
    province: 'Bagmati',
    popularFor: ['Culture & Heritage'],
    bestTime: 'Oct – Mar',
    elevation: '4,600 ft',
    isPopular: false,
    image:
      'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=800&q=80',
    description:
      'UNESCO heritage city known for pottery squares, temples and Newari cuisine.',
  },
  {
    slug: 'nagarkot',
    name: 'Nagarkot',
    tagline: 'Sunrise Views',
    category: 'nature',
    region: 'Bhaktapur',
    province: 'Bagmati',
    popularFor: ['Nature & Scenic Views'],
    bestTime: 'Oct – Mar',
    elevation: '7,200 ft',
    isPopular: false,
    image:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=800&q=80',
    description:
      'Hill station near Kathmandu famous for Himalayan sunrise panoramas.',
  },
  {
    slug: 'gokyo',
    name: 'Gokyo Lakes',
    tagline: 'Turquoise Alpine Lakes',
    category: 'adventure',
    region: 'Solukhumbu',
    province: 'Koshi',
    popularFor: ['Adventure', 'Trekking', 'Nature & Scenic Views'],
    bestTime: 'Mar – May',
    elevation: '15,720 ft',
    isPopular: true,
    image:
      'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=800&q=80',
    description:
      'High-altitude lakes with glacier views and a dramatic Everest panorama.',
  },
  {
    slug: 'janakpur',
    name: 'Janakpur',
    tagline: 'City of Temples',
    category: 'cultural',
    region: 'Dhanusha',
    province: 'Madhesh',
    popularFor: ['Culture & Heritage'],
    bestTime: 'Oct – Mar',
    elevation: '256 ft',
    isPopular: false,
    image:
      'https://images.unsplash.com/photo-1524492412937-b28074a5d7da?auto=format&fit=crop&w=800&q=80',
    description:
      'Historic Mithila city known for Janaki Temple, art and cultural festivals.',
  },
  {
    slug: 'tansen',
    name: 'Tansen',
    tagline: 'Hilltown Charm',
    category: 'cultural',
    region: 'Palpa',
    province: 'Lumbini',
    popularFor: ['Culture & Heritage', 'Nature & Scenic Views'],
    bestTime: 'Sep – Apr',
    elevation: '4,430 ft',
    isPopular: false,
    image:
      'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=800&q=80',
    description:
      'Quiet hill town with Newari architecture, viewpoints and local crafts.',
  },
  {
    slug: 'shivapuri',
    name: 'Shivapuri',
    tagline: 'National Park Escape',
    category: 'nature',
    region: 'Kathmandu',
    province: 'Bagmati',
    popularFor: ['Nature & Scenic Views', 'Adventure'],
    bestTime: 'Oct – May',
    elevation: '8,970 ft',
    isPopular: false,
    image:
      'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=800&q=80',
    description:
      'Forest trails and viewpoints just outside Kathmandu for day hikes and wildlife.',
  },
];

export async function seedDestinations() {
  for (const place of destinations) {
    const enriched = withDefaults(place);
    // Insert missing catalog rows only. Admin edits (image, gallery, places)
    // must stay on that destination and must not be reset on restart.
    await Destination.updateOne(
      { slug: place.slug },
      { $setOnInsert: enriched },
      { upsert: true }
    );
  }
  return Destination.countDocuments();
}
