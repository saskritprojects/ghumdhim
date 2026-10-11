/** Date helpers for booking availability (UTC day boundaries). */

export function startOfDay(input) {
  const d = new Date(input);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

export function endOfDay(input) {
  const d = startOfDay(input);
  d.setUTCHours(23, 59, 59, 999);
  return d;
}

/** Days from checkIn inclusive to checkOut exclusive. */
export function eachDay(checkIn, checkOut) {
  const days = [];
  const cur = startOfDay(checkIn);
  const end = startOfDay(checkOut);
  while (cur < end) {
    days.push(new Date(cur));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return days;
}

export function overlapsRange(aStart, aEnd, bStart, bEnd) {
  const as = startOfDay(aStart).getTime();
  const ae = startOfDay(aEnd || aStart).getTime();
  const bs = startOfDay(bStart).getTime();
  const be = startOfDay(bEnd || bStart).getTime();
  return as < be && bs < ae;
}

export function nightsBetween(checkIn, checkOut) {
  const ms = startOfDay(checkOut) - startOfDay(checkIn);
  return Math.max(1, Math.round(ms / (24 * 60 * 60 * 1000)));
}

export function hoursUntil(date) {
  return (new Date(date).getTime() - Date.now()) / (1000 * 60 * 60);
}
