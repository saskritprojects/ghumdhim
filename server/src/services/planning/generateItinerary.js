import { scheduleActivities } from './scheduleActivities.js';

const DEFAULT_PACKING = [
  'Passport / ID',
  'Comfortable walking shoes',
  'Light jacket',
  'Sunscreen & hat',
  'Reusable water bottle',
  'Power bank',
  'Cash (NPR) & cards',
];

const DEFAULT_DOCUMENTS = [
  'Passport photocopy',
  'Travel insurance',
  'Hotel booking confirmations',
  'Emergency contacts',
];

/**
 * Compose a day-by-day itinerary with hotel/activity stubs.
 */
export function generateItinerary({
  destinations = [],
  days = 3,
  travellers = 1,
  interests = [],
  budget = 0,
  hotels = [],
  activities = [],
  startDate = null,
}) {
  const dayCount = Math.max(1, Number(days) || 3);
  const travellerCount = Math.max(1, Number(travellers) || 1);
  const ordered = destinations.length ? destinations : [];

  if (!ordered.length) {
    return {
      days: [],
      estimatedCosts: {
        hotel: 0,
        guide: 0,
        activity: 0,
        transport: 0,
        food: 0,
        total: 0,
      },
      packingChecklist: DEFAULT_PACKING.map((item) => ({ item, checked: false })),
      documentChecklist: DEFAULT_DOCUMENTS.map((item) => ({
        item,
        checked: false,
      })),
    };
  }

  const daysPerDest = Math.max(1, Math.floor(dayCount / ordered.length));
  const remainder = dayCount % ordered.length;

  const itineraryDays = [];
  let dayNumber = 1;
  const baseDate = startDate ? new Date(startDate) : null;

  for (let i = 0; i < ordered.length && dayNumber <= dayCount; i += 1) {
    const dest = ordered[i];
    const span = daysPerDest + (i < remainder ? 1 : 0);
    const hotel =
      hotels.find(
        (h) =>
          String(h.destination).toLowerCase() ===
          String(dest.name).toLowerCase()
      ) || hotels[i % Math.max(1, hotels.length)] || null;

    for (let d = 0; d < span && dayNumber <= dayCount; d += 1) {
      const date = baseDate
        ? new Date(baseDate.getTime() + (dayNumber - 1) * 86400000)
        : null;

      const items = [];
      if (d === 0 && i > 0) {
        items.push({
          type: 'transport',
          title: `Travel to ${dest.name}`,
          startTime: '08:00',
          endTime: '12:00',
          location: dest.name,
          cost: 2500,
          lat: dest.latitude ?? null,
          lng: dest.longitude ?? null,
          refId: dest._id,
          refModel: 'Destination',
        });
      }

      if (hotel && d === 0) {
        items.push({
          type: 'hotel',
          title: `Check-in: ${hotel.name}`,
          startTime: '14:00',
          endTime: '15:00',
          location: hotel.location || dest.name,
          cost: hotel.pricePerNight || 0,
          lat: hotel.latitude ?? null,
          lng: hotel.longitude ?? null,
          refId: hotel._id,
          refModel: 'Hotel',
        });
      }

      const attraction = (dest.attractions || [])[d] || (dest.highlights || [])[d];
      if (attraction) {
        items.push({
          type: 'attraction',
          title: attraction.name || 'Explore local highlight',
          startTime: '10:00',
          endTime: '13:00',
          location: dest.name,
          cost: 500,
          lat: attraction.latitude ?? dest.latitude ?? null,
          lng: attraction.longitude ?? dest.longitude ?? null,
          refId: dest._id,
          refModel: 'Destination',
        });
      } else {
        items.push({
          type: 'free',
          title: `Explore ${dest.name}`,
          startTime: '10:00',
          endTime: '13:00',
          location: dest.name,
          cost: 0,
          lat: dest.latitude ?? null,
          lng: dest.longitude ?? null,
          refId: dest._id,
          refModel: 'Destination',
        });
      }

      if (interests.includes('food') || interests.includes('culture')) {
        items.push({
          type: 'food',
          title: `Local dining in ${dest.name}`,
          startTime: '19:00',
          endTime: '20:30',
          location: dest.name,
          cost: 800 * travellerCount,
          lat: dest.latitude ?? null,
          lng: dest.longitude ?? null,
          refId: null,
          refModel: '',
        });
      }

      itineraryDays.push({
        dayNumber,
        date,
        destination: dest._id,
        destinationName: dest.name,
        items,
        notes: '',
      });
      dayNumber += 1;
    }
  }

  while (dayNumber <= dayCount && ordered.length) {
    const dest = ordered[ordered.length - 1];
    itineraryDays.push({
      dayNumber,
      date: baseDate
        ? new Date(baseDate.getTime() + (dayNumber - 1) * 86400000)
        : null,
      destination: dest._id,
      destinationName: dest.name,
      items: [
        {
          type: 'free',
          title: `Flexible day in ${dest.name}`,
          startTime: '09:00',
          endTime: '17:00',
          location: dest.name,
          cost: 0,
          lat: dest.latitude ?? null,
          lng: dest.longitude ?? null,
          refId: dest._id,
          refModel: 'Destination',
        },
      ],
      notes: '',
    });
    dayNumber += 1;
  }

  const scheduled = scheduleActivities(itineraryDays, activities, {
    maxPerDay: 1,
    prefs: { interests, budget, days },
  });

  let hotelCost = 0;
  let activityCost = 0;
  let transportCost = 0;
  let foodCost = 0;

  for (const day of scheduled) {
    for (const item of day.items || []) {
      const c = Number(item.cost) || 0;
      if (item.type === 'hotel') hotelCost += c;
      else if (item.type === 'activity') activityCost += c * travellerCount;
      else if (item.type === 'transport') transportCost += c;
      else if (item.type === 'food') foodCost += c;
    }
  }

  // Assume lodging each night
  if (hotelCost === 0 && hotels.length) {
    hotelCost = (hotels[0].pricePerNight || 4000) * Math.max(0, dayCount - 1);
  }

  const guideCost = Math.round(dayCount * 3500 * 0.5);
  const total =
    hotelCost + activityCost + transportCost + foodCost + guideCost;

  return {
    days: scheduled.map(({ destinationName, ...rest }) => {
      const dayTotal = (rest.items || []).reduce(
        (s, item) => s + (Number(item.cost) || 0),
        0
      );
      return { ...rest, dayBudget: Math.round(dayTotal) };
    }),
    estimatedCosts: {
      hotel: Math.round(hotelCost),
      guide: guideCost,
      activity: Math.round(activityCost),
      transport: Math.round(transportCost),
      food: Math.round(foodCost),
      total: Math.round(total),
    },
    packingChecklist: DEFAULT_PACKING.map((item) => ({ item, checked: false })),
    documentChecklist: DEFAULT_DOCUMENTS.map((item) => ({
      item,
      checked: false,
    })),
  };
}
