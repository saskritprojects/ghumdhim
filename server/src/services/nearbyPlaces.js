import Activity from '../models/Activity.js';
import Destination from '../models/Destination.js';
import Hotel from '../models/Hotel.js';
import { publicListingFilter, publicHotelFilter } from '../utils/listingFilter.js';
import { haversineKm } from './planning/geo.js';

function formatDistance(km) {
  if (!Number.isFinite(km)) return '';
  if (km < 1) return `${Math.max(1, Math.round(km * 1000))} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

function pushPoint(list, seen, { name, latitude, longitude, type }) {
  const label = String(name || '').trim();
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!label || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
  const key = label.toLowerCase();
  if (seen.has(key)) return;
  seen.add(key);
  list.push({ name: label, latitude: lat, longitude: lng, type: type || 'place' });
}

/**
 * Nearby places from real catalog coordinates — no invented distances.
 */
export async function nearbyFromCoords({
  latitude,
  longitude,
  destination,
  excludeId,
  excludeName,
  limit = 6,
  maxKm = 40,
} = {}) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return [];

  const destName = String(destination || '').trim();
  const destRegex = destName
    ? new RegExp(destName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
    : null;

  const [place, activities, hotels] = await Promise.all([
    destRegex
      ? Destination.findOne({
          $or: [{ name: destRegex }, { slug: destRegex }],
        }).lean()
      : null,
    destRegex
      ? Activity.find(
          publicListingFilter({
            destination: destRegex,
            latitude: { $ne: null },
            longitude: { $ne: null },
          })
        )
          .select('name latitude longitude')
          .lean()
      : [],
    destRegex
      ? Hotel.find(
          await publicHotelFilter({
            destination: destRegex,
            latitude: { $ne: null },
            longitude: { $ne: null },
          })
        )
          .select('name latitude longitude')
          .lean()
      : [],
  ]);

  const points = [];
  const seen = new Set();
  const skip = String(excludeName || '')
    .trim()
    .toLowerCase();
  if (skip) seen.add(skip);

  if (place) {
    pushPoint(points, seen, {
      name: place.name,
      latitude: place.latitude,
      longitude: place.longitude,
      type: 'destination',
    });
    for (const attraction of place.attractions || []) {
      pushPoint(points, seen, {
        name: attraction.name,
        latitude: attraction.latitude,
        longitude: attraction.longitude,
        type: 'landmark',
      });
    }
  }

  for (const activity of activities) {
    if (excludeId && String(activity._id) === String(excludeId)) continue;
    pushPoint(points, seen, {
      name: activity.name,
      latitude: activity.latitude,
      longitude: activity.longitude,
      type: 'activity',
    });
  }

  for (const hotel of hotels) {
    if (excludeId && String(hotel._id) === String(excludeId)) continue;
    pushPoint(points, seen, {
      name: hotel.name,
      latitude: hotel.latitude,
      longitude: hotel.longitude,
      type: 'stay',
    });
  }

  return points
    .map((point) => ({
      name: point.name,
      type: point.type,
      km: haversineKm(lat, lng, point.latitude, point.longitude),
    }))
    .filter(
      (point) =>
        Number.isFinite(point.km) && point.km >= 0.05 && point.km <= maxKm
    )
    .sort((a, b) => a.km - b.km)
    .slice(0, limit)
    .map((point) => ({
      name: point.name,
      distance: formatDistance(point.km),
      type: point.type,
    }));
}

function median(values) {
  const nums = values.filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (!nums.length) return 0;
  return nums[Math.floor(nums.length / 2)];
}

/** Median stay + activity prices from live catalog listings. */
export async function catalogDailyBudget(destinationName) {
  const destName = String(destinationName || '').trim();
  if (!destName) return null;
  const destRegex = new RegExp(
    destName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
    'i'
  );
  const [hotels, activities] = await Promise.all([
    Hotel.find(await publicHotelFilter({ destination: destRegex }))
      .select('pricePerNight')
      .lean(),
    Activity.find(publicListingFilter({ destination: destRegex }))
      .select('price')
      .lean(),
  ]);
  const stay = median(hotels.map((h) => Number(h.pricePerNight)));
  const activity = median(activities.map((a) => Number(a.price)));
  const total = stay + activity;
  return total > 0 ? Math.round(total) : null;
}
