import HotelOffer, {
  OFFER_BLOCKING_STATUSES,
  OFFER_STATUSES,
} from '../../models/HotelOffer.js';

export const MIN_DISCOUNT_PERCENT = 1;
export const MAX_DISCOUNT_PERCENT = 95;
export const MIN_ADMIN_FEE = 10;

export { OFFER_STATUSES, OFFER_BLOCKING_STATUSES };

export function roundMoney(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n);
}

export function discountPriceFromPercent(originalPrice, percent) {
  const original = roundMoney(originalPrice);
  const pct = Number(percent);
  if (!Number.isFinite(pct)) return original;
  const clamped = Math.min(
    MAX_DISCOUNT_PERCENT,
    Math.max(MIN_DISCOUNT_PERCENT, pct)
  );
  return roundMoney(original * (1 - clamped / 100));
}

export function percentFromPrices(originalPrice, discountedPrice) {
  const original = Number(originalPrice);
  const discounted = Number(discountedPrice);
  if (!Number.isFinite(original) || original <= 0) return 0;
  if (!Number.isFinite(discounted) || discounted < 0) return 0;
  const pct = ((original - discounted) / original) * 100;
  return Math.round(pct * 100) / 100;
}

export function validateDiscountPercent(percent) {
  const pct = Number(percent);
  if (!Number.isFinite(pct)) {
    return { ok: false, message: 'Discount percentage is required' };
  }
  if (pct < MIN_DISCOUNT_PERCENT || pct > MAX_DISCOUNT_PERCENT) {
    return {
      ok: false,
      message: `Discount must be between ${MIN_DISCOUNT_PERCENT}% and ${MAX_DISCOUNT_PERCENT}%`,
    };
  }
  return { ok: true, percent: Math.round(pct * 100) / 100 };
}

export function validateAdminFee(fee) {
  const amount = Number(fee);
  if (!Number.isFinite(amount)) {
    return { ok: false, message: 'Administration fee is required' };
  }
  if (amount < MIN_ADMIN_FEE) {
    return {
      ok: false,
      message: `Administration fee must be at least NPR ${MIN_ADMIN_FEE}`,
    };
  }
  return { ok: true, fee: roundMoney(amount) };
}

export function validateOfferTill(value, now = new Date()) {
  const till = value ? new Date(value) : null;
  if (!till || Number.isNaN(till.getTime())) {
    return { ok: false, message: 'Offer Till date/time is required' };
  }
  if (till.getTime() <= now.getTime()) {
    return { ok: false, message: 'Offer Till must be in the future' };
  }
  return { ok: true, offerTill: till };
}

export function isOfferExpired(offer, now = new Date()) {
  if (!offer?.offerTill) return false;
  const till = new Date(offer.offerTill);
  if (Number.isNaN(till.getTime())) return false;
  return till.getTime() <= now.getTime();
}

export function appendOfferHistory(
  offer,
  { actor = null, actorRole = '', toStatus, note = '', meta = {} } = {}
) {
  const fromStatus = offer.status || '';
  offer.history = Array.isArray(offer.history) ? offer.history : [];
  offer.history.push({
    at: new Date(),
    actor: actor?._id || actor || null,
    actorRole,
    fromStatus,
    toStatus,
    note: String(note || '').slice(0, 500),
    meta: meta || {},
  });
  offer.status = toStatus;
  return offer;
}

export async function findBlockingOffer(hotelId, roomId, excludeId = null) {
  const filter = {
    hotel: hotelId,
    roomId,
    status: { $in: OFFER_BLOCKING_STATUSES },
  };
  if (excludeId) filter._id = { $ne: excludeId };
  return HotelOffer.findOne(filter).lean();
}

/**
 * Resolve the single active paid offer for a room, if not expired.
 * Does not mutate; call expireStaleOffers separately when needed.
 */
export async function resolveActiveOfferForRoom(hotelId, roomId, now = new Date()) {
  if (!hotelId || !roomId) return null;
  const offer = await HotelOffer.findOne({
    hotel: hotelId,
    roomId,
    status: 'active',
    offerTill: { $gt: now },
  })
    .sort({ activatedAt: -1 })
    .lean();
  return offer || null;
}

export async function resolveActiveOffersForHotel(hotelId, now = new Date()) {
  if (!hotelId) return [];
  return HotelOffer.find({
    hotel: hotelId,
    status: 'active',
    offerTill: { $gt: now },
  })
    .sort({ activatedAt: -1 })
    .lean();
}

export function publicOfferPricing(room, offer) {
  const original = roundMoney(
    offer?.originalPrice ?? room?.pricePerNight ?? 0
  );
  if (!offer || offer.status !== 'active' || isOfferExpired(offer)) {
    return {
      originalPrice: original,
      effectivePrice: original,
      discountPercentage: 0,
      hasActiveOffer: false,
      offerId: null,
      offerTill: null,
      savings: 0,
    };
  }
  const percent = Number(offer.approvedPercent) || 0;
  const discounted = roundMoney(
    offer.approvedPrice ?? discountPriceFromPercent(original, percent)
  );
  return {
    originalPrice: original,
    effectivePrice: discounted,
    discountPercentage: percent,
    hasActiveOffer: true,
    offerId: String(offer._id),
    offerTill: offer.offerTill,
    savings: Math.max(0, original - discounted),
  };
}

export function mapRoomWithOffer(room, offer) {
  const pricing = publicOfferPricing(room, offer);
  return {
    ...(typeof room?.toObject === 'function' ? room.toObject() : room),
    ...pricing,
    pricePerNight: pricing.effectivePrice,
    listPricePerNight: pricing.originalPrice,
  };
}

function offerByRoom(offers = []) {
  const map = new Map();
  for (const offer of offers) {
    const key = String(offer.roomId);
    if (!map.has(key)) map.set(key, offer);
  }
  return map;
}

/**
 * Public pricing for a hotel: rooms with their own offers, plus the rate cards
 * quote. That rate always comes from one room — a live offer when the hotel has
 * one, otherwise the cheapest room — so the badge, struck price and rate agree.
 */
export function applyOffersToHotel(hotel, offers = []) {
  const byRoom = offerByRoom(offers);
  const rooms = (hotel.rooms || []).map((room) =>
    mapRoomWithOffer(room, byRoom.get(String(room._id)))
  );

  const basePricing = publicOfferPricing(
    { pricePerNight: hotel.pricePerNight },
    null
  );
  const cheapest =
    [...rooms, basePricing]
      .filter((r) => Number(r.effectivePrice) > 0)
      .sort((a, b) => a.effectivePrice - b.effectivePrice)[0] || basePricing;

  const bestOffer =
    rooms
      .filter((r) => r.hasActiveOffer)
      .sort((a, b) => b.discountPercentage - a.discountPercentage)[0] || null;

  const quote = bestOffer || cheapest;

  return {
    hotel,
    rooms,
    // Cheapest bookable rate, for "from" copy and budget matching.
    fromPrice: cheapest.effectivePrice,
    hotelPricing: {
      originalPrice: quote.originalPrice,
      effectivePrice: quote.effectivePrice,
      discountPercentage: quote.discountPercentage,
      hasActiveOffer: Boolean(bestOffer),
      offerTill: quote.offerTill || null,
    },
  };
}

export function offerCancelledByRole(offer) {
  if (offer?.cancelledByRole) return String(offer.cancelledByRole);
  const history = Array.isArray(offer?.history) ? offer.history : [];
  for (let i = history.length - 1; i >= 0; i -= 1) {
    if (history[i]?.toStatus === 'cancelled') {
      return String(history[i].actorRole || '');
    }
  }
  return '';
}

export function isAdminVisibleOffer(offer) {
  if (!offer) return false;
  if (offer.status !== 'cancelled') return true;
  return offerCancelledByRole(offer) === 'admin';
}

export async function expireStaleOffers(now = new Date()) {
  const stale = await HotelOffer.find({
    status: 'active',
    offerTill: { $lte: now },
  });
  let count = 0;
  const { publishOfferChange } = await import('./offerEvents.js');
  for (const offer of stale) {
    appendOfferHistory(offer, {
      actorRole: 'system',
      toStatus: 'expired',
      note: 'Offer Till elapsed',
    });
    offer.expiredAt = now;
    await offer.save();
    await publishOfferChange(offer);
    count += 1;
  }
  return count;
}

function serializeRef(value, keys = []) {
  if (!value) return '';
  if (typeof value === 'object' && value._id) {
    const out = { _id: String(value._id) };
    keys.forEach((key) => {
      if (value[key] != null) out[key] = value[key];
    });
    return out;
  }
  return String(value);
}

export function serializeOffer(offer) {
  if (!offer) return null;
  const doc = typeof offer.toObject === 'function' ? offer.toObject() : offer;
  const hotel = serializeRef(doc.hotel, [
    'name',
    'slug',
    'destination',
    'location',
  ]);
  const owner = serializeRef(doc.owner, ['name', 'email', 'phone']);
  return {
    ...doc,
    id: String(doc._id),
    _id: String(doc._id),
    hotel,
    hotelName:
      (typeof hotel === 'object' ? hotel.name : '') || doc.hotelName || '',
    owner,
    ownerName: typeof owner === 'object' ? owner.name || '' : '',
    ownerEmail: typeof owner === 'object' ? owner.email || '' : '',
    roomId: String(doc.roomId),
    cancelledByRole: offerCancelledByRole(doc),
    isExpired: isOfferExpired(doc),
  };
}

export function buildPriceSnapshot({
  originalNightly,
  chargedNightly,
  discountPercentage = 0,
  offerId = null,
  offerTill = null,
  nights = 1,
}) {
  const original = roundMoney(originalNightly);
  const charged = roundMoney(chargedNightly);
  const n = Math.max(1, Number(nights) || 1);
  return {
    originalNightly: original,
    chargedNightly: charged,
    discountPercentage: Number(discountPercentage) || 0,
    offerId: offerId ? String(offerId) : null,
    offerTill: offerTill || null,
    nights: n,
    quotedAt: new Date(),
    totalOriginal: original * n,
    totalCharged: charged * n,
    savings: Math.max(0, (original - charged) * n),
  };
}
