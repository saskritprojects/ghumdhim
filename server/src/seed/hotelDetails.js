const GALLERY = [
  'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1400&q=80',
  'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1582719508461-905c673771fd?auto=format&fit=crop&w=900&q=80',
];

const DEFAULT_AMENITIES = [
  'Free Wi-Fi',
  'Restaurant',
  'Free Parking',
  'Airport Transfer',
];

export const hotelDetails = {
  'hotel-lakefront-pokhara': {
    about:
      'Hotel Lakefront Pokhara offers a refined lakeside escape with mountain views, an outdoor pool, and easy access to Lakeside’s cafés and promenade. Wake up to Phewa Lake reflections and unwind with spa, rooftop dining, and attentive 24/7 service.',
    gallery: [
      'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1400&q=80',
      'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1540541338287-41700207dee6?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=900&q=80',
    ],
    amenities: [
      'Free Wi-Fi',
      'Swimming Pool',
      'Restaurant',
      'Spa & Wellness',
      'Free Parking',
      'Airport Transfer',
    ],
    highlights: [
      'Stunning lake and mountain views',
      'Steps away from Lakeside Pokhara',
      'Rooftop restaurant & bar',
      'Yoga & wellness activities',
      '24/7 front desk and room service',
    ],
    nearby: [
      { name: 'Phewa Lake', distance: '0.2 km', type: 'lake' },
      { name: 'Lakeside Street', distance: '0.3 km', type: 'street' },
      { name: 'World Peace Pagoda', distance: '3.5 km', type: 'landmark' },
      { name: 'Sarangkot', distance: '8 km', type: 'viewpoint' },
    ],
    reviewCount: 312,
  },
  'fishtail-lodge-pokhara': {
    about:
      'A signature Pokhara resort set against lake and Fishtail mountain views, ideal for couples and leisure travelers seeking calm luxury.',
    amenities: [
      'Free Wi-Fi',
      'Swimming Pool',
      'Restaurant',
      'Lake View',
      'Free Parking',
      'Spa & Wellness',
    ],
    highlights: [
      'Private lakeside setting',
      'Iconic Machhapuchhre views',
      'Gourmet dining options',
      'Spa and wellness facilities',
      'Boat access nearby',
    ],
    nearby: [
      { name: 'Phewa Lake', distance: '0.1 km', type: 'lake' },
      { name: 'Lakeside', distance: '1 km', type: 'street' },
    ],
    reviewCount: 420,
  },
  'heritage-boutique-kathmandu': {
    about:
      'An elegant boutique hotel in Thamel combining Newari-inspired design with modern comforts — perfect for culture-focused city stays.',
    amenities: [
      'Free Wi-Fi',
      'Restaurant',
      'Breakfast',
      'City View',
      'Airport Transfer',
    ],
    highlights: [
      'Walk to Thamel attractions',
      'Heritage-inspired interiors',
      'Complimentary breakfast',
      'Helpful local concierge',
    ],
    nearby: [
      { name: 'Thamel', distance: '0.1 km', type: 'street' },
      { name: 'Kathmandu Durbar Square', distance: '1.2 km', type: 'landmark' },
    ],
    reviewCount: 268,
  },
};

export function withHotelDefaults(hotel) {
  const extra = hotelDetails[hotel.slug] || {};
  const gallery =
    extra.gallery?.length > 0
      ? extra.gallery
      : [hotel.image, ...GALLERY.filter((g) => g !== hotel.image)].slice(0, 5);

  const amenityMap = {
    WiFi: 'Free Wi-Fi',
    Pool: 'Swimming Pool',
    'Lake View': 'Lake View',
    Restaurant: 'Restaurant',
    Breakfast: 'Restaurant',
    Parking: 'Free Parking',
    'Airport Transfer': 'Airport Transfer',
    Spa: 'Spa & Wellness',
  };

  const mappedAmenities = (hotel.amenities || []).map(
    (a) => amenityMap[a] || a
  );

  return {
    ...hotel,
    about: extra.about || hotel.description || `${hotel.name} in ${hotel.location}.`,
    gallery,
    amenities:
      extra.amenities ||
      [...new Set([...mappedAmenities, ...DEFAULT_AMENITIES])].slice(0, 6),
    highlights:
      extra.highlights ||
      [
        `Comfortable ${hotel.propertyType?.toLowerCase() || 'stay'} in ${hotel.destination}`,
        `Rated ${hotel.rating}/5 by guests`,
        `${hotel.stars}-star property standards`,
        'Helpful front desk support',
        'Great base for exploring nearby sights',
      ],
    nearby:
      extra.nearby ||
      [
        {
          name: `${hotel.destination} Center`,
          distance: '1 km',
          type: 'place',
        },
        { name: 'Local Market', distance: '0.8 km', type: 'street' },
      ],
    reviewCount: extra.reviewCount ?? hotel.reviewCount ?? 120,
    verified: hotel.verified !== false,
  };
}
