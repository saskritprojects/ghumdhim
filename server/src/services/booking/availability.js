import { startOfDay, endOfDay, eachDay, overlapsRange } from './dates.js';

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
    return overlapsRange(b.startDate, b.endDate || b.startDate, start, end);
  });
  if (overlapping.length) {
    return { ok: false, reason: 'Guide already booked for those dates' };
  }
  return { ok: true };
}

export function isActivityAvailable(activity, date, participants, existingBookings = []) {
  const day = startOfDay(date);
  const max = activity.maxParticipants || 20;
  const slot = (activity.capacityPerDate || []).find(
    (c) => dayKey(c.date) === dayKey(day)
  );
  const capacity = slot?.capacity ?? max;
  const alreadyBooked =
    (slot?.booked || 0) +
    existingBookings
      .filter(
        (b) =>
          !['rejected', 'cancelled'].includes(b.status) &&
          dayKey(b.date) === dayKey(day)
      )
      .reduce((sum, b) => sum + (b.participants || 1), 0);

  if (alreadyBooked + participants > capacity) {
    return { ok: false, reason: 'Not enough capacity on that date' };
  }
  return { ok: true, remaining: capacity - alreadyBooked };
}
