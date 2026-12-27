import { scheduleActivities } from './scheduleActivities.js';
import {
  haversineKm,
  estimateTravelHours,
  estimateTransportCostNpr,
} from './geo.js';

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

function timeToMin(value) {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function minToTime(mins) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function hasCoords(lat, lng) {
  return (
    lat != null &&
    lng != null &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng))
  );
}

function pickHotel(hotels, dest) {
  const name = String(dest?.name || '')
    .toLowerCase()
    .trim();
  const destId = String(dest?._id || '')
    .toLowerCase()
    .trim();
  const matches = (hotels || []).filter((hotel) => {
    const hotelDest = String(hotel.destination || '')
      .toLowerCase()
      .trim();
    return hotelDest === name || hotelDest === destId;
  });
  return (
    matches.find((hotel) => hasCoords(hotel.latitude, hotel.longitude)) ||
    matches[0] ||
    null
  );
}

function placePoint(dest, hotel) {
  const destOk = hasCoords(dest?.latitude, dest?.longitude);
  const hotelOk = hasCoords(hotel?.latitude, hotel?.longitude);
  if (hotelOk && destOk) {
    const km = haversineKm(
      dest.latitude,
      dest.longitude,
      hotel.latitude,
      hotel.longitude
    );
    if (!Number.isFinite(km) || km > 20) {
      return { lat: Number(hotel.latitude), lng: Number(hotel.longitude) };
    }
  }
  if (destOk) {
    return { lat: Number(dest.latitude), lng: Number(dest.longitude) };
  }
  if (hotelOk) {
    return { lat: Number(hotel.latitude), lng: Number(hotel.longitude) };
  }
  return { lat: null, lng: null };
}

function attractionForDay(dest, index) {
  const list = [...(dest.attractions || []), ...(dest.highlights || [])].filter(
    Boolean
  );
  return list[index] || null;
}

function visitItem(dest, hotel, attraction, startTime, endTime, fallbackTitle) {
  const point = placePoint(dest, hotel);
  const attractionOk = hasCoords(attraction?.latitude, attraction?.longitude);
  return {
    type: attraction ? 'attraction' : 'free',
    title: attraction?.name || fallbackTitle,
    startTime,
    endTime,
    location: dest.name,
    cost: 0,
    lat: attractionOk ? Number(attraction.latitude) : point.lat,
    lng: attractionOk ? Number(attraction.longitude) : point.lng,
    refId: dest._id,
    refModel: 'Destination',
  };
}

function hotelItem(hotel, dest, startTime, endTime) {
  const point = placePoint(dest, hotel);
  return {
    type: 'hotel',
    title: `Check-in: ${hotel.name}`,
    startTime,
    endTime,
    location: hotel.location || dest.name,
    cost: hotel.pricePerNight || 0,
    lat: hasCoords(hotel.latitude, hotel.longitude)
      ? Number(hotel.latitude)
      : point.lat,
    lng: hasCoords(hotel.latitude, hotel.longitude)
      ? Number(hotel.longitude)
      : point.lng,
    refId: hotel._id,
    refModel: 'Hotel',
  };
}

function sortItems(items = []) {
  return [...items].sort((a, b) => {
    const ta = timeToMin(a.startTime);
    const tb = timeToMin(b.startTime);
    if (ta == null && tb == null) return 0;
    if (ta == null) return 1;
    if (tb == null) return -1;
    return ta - tb;
  });
}

function defaultDayNote(day) {
  const dest = day.destinationName || 'this stop';
  const parts = (day.items || [])
    .map((item) => `${item.startTime || ''} ${item.title || ''}`.trim())
    .filter(Boolean);
  const text = parts.length
    ? `${dest} plan: ${parts.join(' · ')}.`
    : `Keep ${dest} flexible and stay close to your lodging.`;
  return text.slice(0, 220);
}

function addDinner(items, dest, hotel, interests) {
  if (!interests.includes('food') && !interests.includes('culture')) return;
  const point = placePoint(dest, hotel);
  items.push({
    type: 'meal',
    title: `Local dining in ${dest.name}`,
    startTime: '19:00',
    endTime: '20:30',
    location: dest.name,
    cost: 0,
    lat: point.lat,
    lng: point.lng,
    refId: null,
    refModel: '',
  });
}

function samePlace(a, b) {
  const left = String(a || '')
    .trim()
    .toLowerCase();
  const right = String(b || '')
    .trim()
    .toLowerCase();
  return Boolean(left) && left === right;
}

function dayHasStartingLocation(day, startingLocation) {
  const start = String(startingLocation || '')
    .trim()
    .toLowerCase();
  if (!start) return false;
  return (day?.items || []).some((item) => {
    const title = String(item.title || '')
      .trim()
      .toLowerCase();
    const location = String(item.location || '')
      .trim()
      .toLowerCase();
    return (
      location === start ||
      title === start ||
      title === `start from ${start}`
    );
  });
}

function shiftDayItemsAfter(items, earliestStart) {
  return (items || []).map((item) => {
    const start = timeToMin(item.startTime);
    if (start == null || start >= earliestStart) return item;
    const end = timeToMin(item.endTime);
    const duration = end != null && end > start ? end - start : 60;
    const nextStart = earliestStart;
    const nextEnd = Math.min(21 * 60, nextStart + duration);
    return {
      ...item,
      startTime: minToTime(nextStart),
      endTime: minToTime(nextEnd),
    };
  });
}

export function withDayOneStartingLocation(
  days,
  {
    startingLocation = '',
    startLat = null,
    startLng = null,
    travellers = 1,
  } = {}
) {
  const start = String(startingLocation || '').trim();
  if (!start || !Array.isArray(days) || !days.length) return days;

  const first = days[0];
  if (dayHasStartingLocation(first, start)) return days;

  const destName = first.destinationName || first.destination?.name || '';
  const firstPoint = (first.items || []).find(
    (item) => item.lat != null && item.lng != null
  );
  const startHasCoords = hasCoords(startLat, startLng);
  const startItem = {
    type: 'free',
    title: start,
    startTime: '07:30',
    endTime: '07:45',
    location: start,
    cost: 0,
    lat: startHasCoords ? Number(startLat) : null,
    lng: startHasCoords ? Number(startLng) : null,
    refId: null,
    refModel: '',
  };

  const nextItems = [startItem];
  let readyAt = 8 * 60;

  if (destName && !samePlace(start, destName)) {
    const km =
      startHasCoords && firstPoint
        ? haversineKm(
            Number(startLat),
            Number(startLng),
            Number(firstPoint.lat),
            Number(firstPoint.lng)
          )
        : Infinity;
    const travelHours = estimateTravelHours(km) || 4;
    const travelMins = Math.max(60, Math.round(travelHours * 60));
    const travelStart = 8 * 60;
    const travelEnd = Math.min(18 * 60, travelStart + travelMins);
    nextItems.push({
      type: 'transport',
      title: `Travel to ${destName}`,
      startTime: minToTime(travelStart),
      endTime: minToTime(travelEnd),
      location: destName,
      cost: Number.isFinite(km)
        ? estimateTransportCostNpr(km, travellers)
        : 0,
      lat: firstPoint?.lat ?? null,
      lng: firstPoint?.lng ?? null,
      refId: first.destination || null,
      refModel: first.destination ? 'Destination' : '',
    });
    readyAt = travelEnd + 20;
  }

  const shifted = shiftDayItemsAfter(first.items || [], readyAt);
  const items = sortItems([...nextItems, ...shifted]);
  const dayBudget = items.reduce((sum, item) => sum + (Number(item.cost) || 0), 0);

  return [
    {
      ...first,
      items,
      dayBudget: Math.round(dayBudget),
    },
    ...days.slice(1),
  ];
}

function retotalItinerary(days, travellerCount, hotels) {
  let hotelCost = 0;
  let activityCost = 0;
  let transportCost = 0;
  let foodCost = 0;

  for (const day of days) {
    for (const item of day.items || []) {
      const c = Number(item.cost) || 0;
      if (item.type === 'hotel') hotelCost += c;
      else if (item.type === 'activity') activityCost += c * travellerCount;
      else if (item.type === 'transport') transportCost += c;
      else if (item.type === 'food' || item.type === 'meal') foodCost += c;
    }
  }

  if (hotelCost === 0 && hotels.length) {
    const nightly = Number(hotels[0].pricePerNight);
    hotelCost = nightly > 0 ? nightly * Math.max(0, days.length - 1) : 0;
  }

  const guideCost = 0;
  const total = hotelCost + activityCost + transportCost + foodCost + guideCost;

  return {
    days: days.map((day) => {
      const dayTotal = (day.items || []).reduce(
        (s, item) => s + (Number(item.cost) || 0),
        0
      );
      return { ...day, dayBudget: Math.round(dayTotal) };
    }),
    estimatedCosts: {
      hotel: Math.round(hotelCost),
      guide: guideCost,
      activity: Math.round(activityCost),
      transport: Math.round(transportCost),
      food: Math.round(foodCost),
      total: Math.round(total),
    },
  };
}

/**
 * Compose a day-by-day itinerary with hotel/activity stubs.
 */
export function generateItinerary({
  destinations = [],
  days = 0,
  travellers = 1,
  interests = [],
  budget = 0,
  hotels = [],
  activities = [],
  startDate = null,
  startingLocation = '',
  startLat = null,
  startLng = null,
}) {
  const dayCount = Number(days) > 0 ? Number(days) : 0;
  const travellerCount = Number(travellers) > 0 ? Number(travellers) : 0;
  const ordered = destinations.length ? destinations : [];

  if (!ordered.length || !(dayCount > 0)) {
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
  let prevPoint = null;

  for (let i = 0; i < ordered.length && dayNumber <= dayCount; i += 1) {
    const dest = ordered[i];
    const span = daysPerDest + (i < remainder ? 1 : 0);
    const hotel = pickHotel(hotels, dest);
    const point = placePoint(dest, hotel);

    for (let d = 0; d < span && dayNumber <= dayCount; d += 1) {
      const date = baseDate
        ? new Date(baseDate.getTime() + (dayNumber - 1) * 86400000)
        : null;

      const items = [];
      const morningHighlight = attractionForDay(dest, d * 2);
      const afternoonHighlight = attractionForDay(dest, d * 2 + 1);

      if (d === 0 && i > 0) {
        const km =
          prevPoint && point.lat != null
            ? haversineKm(prevPoint.lat, prevPoint.lng, point.lat, point.lng)
            : Infinity;
        const travelHours = estimateTravelHours(km) || 4;
        const travelMins = Math.max(60, Math.round(travelHours * 60));
        const travelStart = 8 * 60;
        const travelEnd = Math.min(18 * 60, travelStart + travelMins);
        items.push({
          type: 'transport',
          title: `Travel to ${dest.name}`,
          startTime: minToTime(travelStart),
          endTime: minToTime(travelEnd),
          location: dest.name,
          cost: estimateTransportCostNpr(km, travellers),
          lat: point.lat,
          lng: point.lng,
          refId: dest._id,
          refModel: 'Destination',
        });

        let nextStart = travelEnd + 20;
        if (hotel) {
          const checkStart = Math.max(14 * 60, nextStart);
          if (checkStart <= 20 * 60) {
            items.push(
              hotelItem(hotel, dest, minToTime(checkStart), minToTime(checkStart + 60))
            );
            nextStart = checkStart + 70;
          }
        }
        if (nextStart <= 16 * 60) {
          items.push(
            visitItem(
              dest,
              hotel,
              afternoonHighlight,
              minToTime(nextStart),
              minToTime(Math.min(18 * 60, nextStart + 120)),
              `Evening in ${dest.name}`
            )
          );
        }
      } else if (d === 0) {
        items.push(
          visitItem(
            dest,
            hotel,
            morningHighlight,
            '09:30',
            '12:30',
            `Explore ${dest.name}`
          )
        );
        if (hotel) {
          items.push(hotelItem(hotel, dest, '14:00', '15:00'));
        }
        items.push(
          visitItem(
            dest,
            hotel,
            afternoonHighlight,
            '16:00',
            '18:00',
            `Evening in ${dest.name}`
          )
        );
      } else {
        items.push(
          visitItem(
            dest,
            hotel,
            morningHighlight,
            '09:00',
            '12:00',
            `Explore ${dest.name}`
          )
        );
      }

      addDinner(items, dest, hotel, interests);

      itineraryDays.push({
        dayNumber,
        date,
        destination: dest._id,
        destinationName: dest.name,
        items: sortItems(items),
        notes: '',
      });
      dayNumber += 1;
    }

    prevPoint = point;
  }

  while (dayNumber <= dayCount && ordered.length) {
    const dest = ordered[ordered.length - 1];
    const hotel = pickHotel(hotels, dest);
    itineraryDays.push({
      dayNumber,
      date: baseDate
        ? new Date(baseDate.getTime() + (dayNumber - 1) * 86400000)
        : null,
      destination: dest._id,
      destinationName: dest.name,
      items: sortItems([
        visitItem(dest, hotel, attractionForDay(dest, 0), '09:00', '12:00', `Explore ${dest.name}`),
      ]),
      notes: '',
    });
    dayNumber += 1;
  }

  const destById = new Map(ordered.map((dest) => [String(dest._id), dest]));
  const scheduled = scheduleActivities(itineraryDays, activities, {
    maxPerDay: 1,
    prefs: { interests, budget, days },
  }).map((day) => {
    const dest = destById.get(String(day.destination)) || ordered[ordered.length - 1];
    const hotel = pickHotel(hotels, dest);
    const items = [...(day.items || [])];
    const hasAfternoon = items.some((item) => {
      if (!['attraction', 'activity', 'free', 'event'].includes(item.type)) {
        return false;
      }
      const start = timeToMin(item.startTime);
      if (start == null) return false;
      const end = timeToMin(item.endTime);
      const finish = end != null && end > start ? end : start + 60;
      return start < 17 * 60 && finish > 13 * 60;
    });
    if (!hasAfternoon && dest) {
      items.push(
        visitItem(
          dest,
          hotel,
          attractionForDay(dest, 1),
          '14:00',
          '17:00',
          `Afternoon in ${dest.name}`
        )
      );
    }
    const sorted = sortItems(items);
    return {
      ...day,
      items: sorted,
      notes: day.notes || defaultDayNote({ ...day, items: sorted }),
    };
  });

  const withStart = withDayOneStartingLocation(scheduled, {
    startingLocation,
    startLat,
    startLng,
    travellers: travellerCount,
  });
  const totals = retotalItinerary(withStart, travellerCount, hotels);

  return {
    ...totals,
    packingChecklist: DEFAULT_PACKING.map((item) => ({ item, checked: false })),
    documentChecklist: DEFAULT_DOCUMENTS.map((item) => ({
      item,
      checked: false,
    })),
  };
}
