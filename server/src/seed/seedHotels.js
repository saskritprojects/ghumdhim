import Hotel from '../models/Hotel.js';
import { withHotelDefaults } from './hotelDetails.js';

const hotels = [
  {
    slug: 'hotel-lakefront-pokhara',
    name: 'Hotel Lakefront Pokhara',
    destination: 'Pokhara',
    location: 'Lakeside, Pokhara, Nepal',
    description:
      'Lakeside luxury with mountain views, pool, spa and rooftop dining.',
    image:
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 8500,
    stars: 4,
    rating: 0,
    propertyType: 'Hotel',
    amenities: ['WiFi', 'Pool', 'Restaurant', 'Spa', 'Parking', 'Airport Transfer'],
    isFeatured: true,
  },
  {
    slug: 'fishtail-lodge-pokhara',
    name: 'Fishtail Lodge Pokhara',
    destination: 'Pokhara',
    location: 'Lakeside, Pokhara',
    description: 'Luxury resort with stunning lake and mountain views.',
    image:
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 12500,
    stars: 5,
    rating: 0,
    propertyType: 'Resort',
    amenities: ['Pool', 'Lake View', 'Restaurant'],
    isFeatured: true,
  },
  {
    slug: 'heritage-boutique-kathmandu',
    name: 'Heritage Boutique Hotel',
    destination: 'Kathmandu',
    location: 'Thamel, Kathmandu',
    description: 'Elegant boutique stay in the heart of Kathmandu.',
    image:
      'https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 8500,
    stars: 4,
    rating: 0,
    propertyType: 'Boutique Hotel',
    amenities: ['WiFi', 'Breakfast', 'City View'],
    isFeatured: true,
  },
  {
    slug: 'jungle-safari-lodge-chitwan',
    name: 'Jungle Safari Lodge',
    destination: 'Chitwan',
    location: 'Sauraha, Chitwan',
    description: 'Wildlife-facing lodge perfect for safari adventures.',
    image:
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 9800,
    stars: 4,
    rating: 0,
    propertyType: 'Resort',
    amenities: ['Safari Desk', 'Garden', 'Restaurant'],
    isFeatured: true,
  },
  {
    slug: 'everest-view-inn',
    name: 'Everest View Inn',
    destination: 'Namche Bazaar',
    location: 'Namche Bazaar',
    description: 'Comfortable mountain inn with Himalayan panoramas.',
    image:
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 6500,
    stars: 3,
    rating: 0,
    propertyType: 'Hotel',
    amenities: ['Hot Shower', 'Dining', 'Mountain View'],
    isFeatured: true,
  },
  {
    slug: 'lakeside-serenity-pokhara',
    name: 'Lakeside Serenity Hotel',
    destination: 'Pokhara',
    location: 'Phewa Lake, Pokhara',
    description: 'Calm lakeside rooms with easy access to cafés and boating.',
    image:
      'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 7200,
    stars: 4,
    rating: 0,
    propertyType: 'Hotel',
    amenities: ['WiFi', 'Lake Access', 'Café'],
    isFeatured: false,
  },
  {
    slug: 'nagarkot-sunrise-resort',
    name: 'Nagarkot Sunrise Resort',
    destination: 'Nagarkot',
    location: 'Nagarkot Ridge',
    description: 'Hill resort known for Himalayan sunrise views.',
    image:
      'https://images.unsplash.com/photo-1564501049412-61c2a3083791?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 9000,
    stars: 4,
    rating: 0,
    propertyType: 'Resort',
    amenities: ['Sunrise Deck', 'Restaurant', 'Garden'],
    isFeatured: true,
  },
  {
    slug: 'thamel-travellers-inn',
    name: 'Thamel Travellers Inn',
    destination: 'Kathmandu',
    location: 'Thamel, Kathmandu',
    description: 'Budget-friendly inn for backpackers and city explorers.',
    image:
      'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 3200,
    stars: 2,
    rating: 0,
    propertyType: 'Guest House',
    amenities: ['WiFi', 'Shared Lounge', 'Laundry'],
    isFeatured: false,
  },
  {
    slug: 'annapurna-base-lodge',
    name: 'Annapurna Base Lodge',
    destination: 'Annapurna',
    location: 'Ghandruk',
    description: 'Warm lodge stay for trekkers heading into Annapurna.',
    image:
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 4500,
    stars: 3,
    rating: 0,
    propertyType: 'Homestay',
    amenities: ['Home Cooked Meals', 'Mountain View', 'WiFi'],
    isFeatured: false,
  },
  {
    slug: 'bhaktapur-heritage-stay',
    name: 'Bhaktapur Heritage Stay',
    destination: 'Bhaktapur',
    location: 'Pottery Square, Bhaktapur',
    description: 'Heritage rooms steps from temples and courtyards.',
    image:
      'https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 5800,
    stars: 3,
    rating: 0,
    propertyType: 'Boutique Hotel',
    amenities: ['Heritage Courtyard', 'Breakfast', 'WiFi'],
    isFeatured: false,
  },
  {
    slug: 'chitwan-riverside-resort',
    name: 'Chitwan Riverside Resort',
    destination: 'Chitwan',
    location: 'Rapti River, Chitwan',
    description: 'Riverside resort with easy access to jungle activities.',
    image:
      'https://images.unsplash.com/photo-1571003123894-1f0594d2b5d9?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 11000,
    stars: 4,
    rating: 0,
    propertyType: 'Resort',
    amenities: ['Pool', 'River View', 'Safari Desk'],
    isFeatured: true,
  },
  {
    slug: 'pokhara-backpacker-hub',
    name: 'Pokhara Backpacker Hub',
    destination: 'Pokhara',
    location: 'Damside, Pokhara',
    description: 'Social hostel-style stay for budget travelers.',
    image:
      'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 1800,
    stars: 2,
    rating: 0,
    propertyType: 'Guest House',
    amenities: ['WiFi', 'Common Kitchen', 'Lockers'],
    isFeatured: false,
  },
  {
    slug: 'mustang-lo-manthang-inn',
    name: 'Lo Manthang Inn',
    destination: 'Mustang',
    location: 'Lo Manthang',
    description: 'Simple comfort in the heart of Upper Mustang.',
    image:
      'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 5500,
    stars: 3,
    rating: 0,
    propertyType: 'Hotel',
    amenities: ['Hot Water', 'Dining', 'Local Guides'],
    isFeatured: false,
  },
  {
    slug: 'ilam-tea-garden-homestay',
    name: 'Ilam Tea Garden Homestay',
    destination: 'Ilam',
    location: 'Ilam Tea Estates',
    description: 'Homestay among rolling tea gardens and misty hills.',
    image:
      'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 3500,
    stars: 2,
    rating: 0,
    propertyType: 'Homestay',
    amenities: ['Home Meals', 'Garden Walks', 'WiFi'],
    isFeatured: false,
  },
  {
    slug: 'lumbini-peace-hotel',
    name: 'Lumbini Peace Hotel',
    destination: 'Lumbini',
    location: 'Lumbini Sacred Garden Area',
    description: 'Quiet hotel near monasteries and pilgrimage sites.',
    image:
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 6200,
    stars: 3,
    rating: 0,
    propertyType: 'Hotel',
    amenities: ['WiFi', 'Restaurant', 'Garden'],
    isFeatured: false,
  },
  {
    slug: 'bandipur-ridge-boutique',
    name: 'Bandipur Ridge Boutique',
    destination: 'Bandipur',
    location: 'Bandipur Bazaar',
    description: 'Charming boutique rooms on a heritage hilltop ridge.',
    image:
      'https://images.unsplash.com/photo-1618773928121-c32242e63f39?auto=format&fit=crop&w=900&q=80',
    pricePerNight: 8100,
    stars: 4,
    rating: 0,
    propertyType: 'Boutique Hotel',
    amenities: ['Ridge View', 'Café', 'Heritage Walks'],
    isFeatured: true,
  },
];

export const CATALOG_HOTEL_SLUGS = hotels.map((hotel) => hotel.slug);

export async function seedHotels() {
  for (const hotel of hotels) {
    const { verified, listingStatus, ...catalogFields } = withHotelDefaults({
      ...hotel,
    });
    await Hotel.updateOne(
      { slug: hotel.slug },
      {
        $setOnInsert: { ...catalogFields, verified: true, listingStatus: 'approved' },
      },
      { upsert: true }
    );
  }
  return Hotel.countDocuments();
}
