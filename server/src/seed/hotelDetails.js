const AMENITY_LABELS = {
  WiFi: 'Free Wi-Fi',
  Pool: 'Swimming Pool',
  'Lake View': 'Lake View',
  Restaurant: 'Restaurant',
  Breakfast: 'Breakfast',
  Parking: 'Free Parking',
  'Airport Transfer': 'Airport Transfer',
  Spa: 'Spa & Wellness',
};

/** Keep only listing-owned fields. Do not invent gallery, amenities, highlights, or nearby. */
export function withHotelDefaults(hotel) {
  const gallery = [...new Set([hotel.image, ...(hotel.gallery || [])].filter(Boolean))];
  const amenities = [
    ...new Set(
      (hotel.amenities || [])
        .map((item) => AMENITY_LABELS[item] || String(item || '').trim())
        .filter(Boolean)
    ),
  ];

  return {
    ...hotel,
    about: hotel.about || hotel.description || '',
    gallery,
    amenities,
    highlights: Array.isArray(hotel.highlights) ? hotel.highlights.filter(Boolean) : [],
    nearby: [],
    reviewCount: 0,
    rating: 0,
    verified: hotel.verified !== false,
  };
}
