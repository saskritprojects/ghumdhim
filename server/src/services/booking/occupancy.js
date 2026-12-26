const DAY_MS = 86400000;

function startOfDay(value) {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
}

function nightsBetween(start, end) {
  const from = startOfDay(start);
  const to = startOfDay(end);
  return Math.max(0, Math.round((to.getTime() - from.getTime()) / DAY_MS));
}

/** Room-night occupancy for the last 30 days. Null when inventory is unpublished. */
export function hotelOccupancyRate(hotel, bookings = [], now = new Date()) {
  const inventory = (hotel?.rooms || []).reduce(
    (sum, room) => sum + (Number(room.totalCount) || 0),
    0
  );
  if (!(inventory > 0)) return null;

  const windowEnd = startOfDay(now);
  const windowStart = new Date(windowEnd.getTime() - 30 * DAY_MS);
  const windowNights = 30;
  let occupied = 0;

  for (const booking of bookings) {
    if (!['confirmed', 'checked_in', 'completed'].includes(booking.status)) {
      continue;
    }
    const start = booking.checkIn || booking.startDate;
    const end = booking.endDate || booking.checkOut;
    if (!start || !end) continue;
    const overlapStart = new Date(Math.max(startOfDay(start).getTime(), windowStart.getTime()));
    const overlapEnd = new Date(Math.min(startOfDay(end).getTime(), windowEnd.getTime()));
    occupied += nightsBetween(overlapStart, overlapEnd);
  }

  return Math.min(100, Math.round((occupied / (inventory * windowNights)) * 100));
}
