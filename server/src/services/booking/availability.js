import { startOfDay, endOfDay, eachDay, overlapsRange } from './dates.js';
import { normalizeTimeSlot } from '../../utils/activitySlots.js';

export { startOfDay, endOfDay };

function dayKey(d) {
  const x = new Date(d);
  return `${x.getUTCFullYear()}-${x.getUTCMonth()}-${x.getUTCDate()}`;
}

/** Check room availability for [checkIn, checkOut) excluding a booking id. */
export function isRoomAvailable(hotel, roomId, checkIn, checkOut, existingBookings = []) {
  const rooms = hotel.rooms || [];
  const room = rooms.id
    ? rooms.id(roomId)
    : rooms.find((r) => String(r._id) === String(roomId));
  if (!room) {
    // Fallback: first room if id mismatch after seed
    if (rooms.length === 1) {
      return isRoomAvailable(
        { ...hotel, rooms },
        rooms[0]._id,
        checkIn,
        checkOut,
        existingBookings
      );
    }
    return { ok: false, reason: 'Room not found' };
  }

  const blocked = new Set((room.blockedDates || []).map((d) => dayKey(d)));
  for (const day of eachDay(checkIn, checkOut)) {
    if (blocked.has(dayKey(day))) {
      return { ok: false, reason: 'Room blocked on selected dates' };
    }
  }

  const overlapping = existingBookings.filter((b) => {
    if (String(b.roomId) !== String(room._id) && String(b.roomId) !== String(roomId)) {
      return false;
    }
    if (['rejected', 'cancelled'].includes(b.status)) return false;
    return overlapsRange(b.checkIn, b.checkOut, checkIn, checkOut);
  });

  if (overlapping.length >= (room.totalCount || 1)) {
    return { ok: false, reason: 'Room not available for those dates' };
  }
  return { ok: true, room };
}

export function isGuideAvailable(guide, startDate, endDate, existingBookings = []) {
  const start = startOfDay(startDate);
  const end = endOfDay(endDate || startDate);
  for (const d of guide.unavailableDates || []) {
    const u = startOfDay(d);
    if (u >= start && u <= end) {
      return { ok: false, reason: 'Guide marked unavailable on those dates' };
    }
  }
  const overlapping = existingBookings.filter((b) => {
    if (['rejected', 'cancelled'].includes(b.status)) return false;
    const bStart = startOfDay(b.startDate);
    const bEnd = endOfDay(b.endDate || b.startDate);
    return bStart <= end && start <= bEnd;
  });
  if (overlapping.length) {
    return { ok: false, reason: 'Guide already booked for those dates' };
  }
  return { ok: true };
}

export function activityTimeSlots(activity) {
  return (activity?.timeSlots || [])
    .map((slot) => normalizeTimeSlot(slot))
    .filter(Boolean);
}

export function isActivityAvailable(
  activity,
  date,
  participants,
  existingBookings = [],
  timeSlot = ''
) {
  const day = startOfDay(date);
  const slots = activityTimeSlots(activity);
  const chosen = normalizeTimeSlot(timeSlot);
  if (slots.length && !chosen) {
    for (const slot of slots) {
      const result = isActivityAvailable(
        activity,
        date,
        participants,
        existingBookings,
        slot
      );
      if (result.ok) return { ok: true, remaining: result.remaining, timeSlot: '' };
    }
    return { ok: false, reason: 'Not enough capacity on that date' };
  }
  if (slots.length && !slots.includes(chosen)) {
    return { ok: false, reason: 'Choose an available time slot' };
  }
  const max = Number(activity.maxParticipants);
  const dateCap = (activity.capacityPerDate || []).find(
    (c) => dayKey(c.date) === dayKey(day)
  );
  const capacity = dateCap?.capacity ?? (max > 0 ? max : null);
  if (capacity == null) {
    return { ok: true, timeSlot: chosen };
  }
  const alreadyBooked =
    (dateCap?.booked || 0) +
    existingBookings
      .filter((b) => {
        if (['rejected', 'cancelled'].includes(b.status)) return false;
        if (dayKey(b.date) !== dayKey(day)) return false;
        if (!slots.length) return true;
        return String(b.timeSlot || '') === chosen;
      })
      .reduce((sum, b) => sum + (b.participants || 1), 0);

  if (alreadyBooked + participants > capacity) {
    return {
      ok: false,
      reason: slots.length
        ? 'Not enough capacity for that time slot'
        : 'Not enough capacity on that date',
    };
  }
  return {
    ok: true,
    remaining: capacity - alreadyBooked,
    timeSlot: chosen,
  };
}

export function isPackageAvailable(pkg, startDate, travellers, existingBookings = []) {
  if (!startDate) {
    return { ok: false, reason: 'Choose a package start date' };
  }
  const start = new Date(startDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (Number.isNaN(start.getTime()) || start < today) {
    return { ok: false, reason: 'Start date must be today or later' };
  }
  const openDates = Array.isArray(pkg?.availabilityDates)
    ? pkg.availabilityDates.filter(Boolean)
    : [];
  if (openDates.length) {
    const match = openDates.some((d) => dayKey(d) === dayKey(start));
    if (!match) {
      return { ok: false, reason: 'Package is not available on that date' };
    }
  }
  const capacity = Number(pkg?.maxTravellers);
  const party = Math.max(1, Number(travellers) || 1);
  if (!(capacity > 0)) {
    return { ok: true };
  }
  if (party > capacity) {
    return { ok: false, reason: `This package allows up to ${capacity} travellers` };
  }
  const alreadyBooked = existingBookings
    .filter(
      (b) =>
        !['rejected', 'cancelled'].includes(b.status) &&
        dayKey(b.startDate) === dayKey(start)
    )
    .reduce((sum, b) => sum + (b.travellers || 1), 0);
  if (alreadyBooked + party > capacity) {
    return { ok: false, reason: 'Not enough package capacity on that date' };
  }
  return { ok: true, remaining: capacity - alreadyBooked };
}
