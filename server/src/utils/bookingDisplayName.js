export function bookingTypeLabel(type) {
  if (type === 'hotel') return 'Hotel';
  if (type === 'guide') return 'Tour Guide';
  if (type === 'activity') return 'Activity Provider';
  if (type === 'package') return 'Activity Provider Package';
  return 'Booking';
}

function listingName(booking = {}) {
  if (booking.type === 'hotel') {
    const hotel = booking.hotel?.name || '';
    const room = booking.roomName || '';
    if (hotel && room) return `${hotel} — ${room}`;
    return hotel || booking.title || '';
  }
  if (booking.type === 'guide') {
    return (
      booking.guide?.name ||
      String(booking.title || '').replace(/^Guide:\s*/i, '')
    );
  }
  if (booking.type === 'activity') {
    return booking.activity?.name || booking.title || '';
  }
  if (booking.type === 'package') {
    return booking.package?.name || booking.title || '';
  }
  return booking.title || booking.name || '';
}

export function bookingDisplayName(booking = {}) {
  const label = bookingTypeLabel(booking.type);
  const name = String(listingName(booking) || '').trim() || 'Travel booking';
  const prefixed = `${label} · `;
  if (name.toLowerCase().startsWith(prefixed.toLowerCase())) return name;
  return `${prefixed}${name}`;
}
