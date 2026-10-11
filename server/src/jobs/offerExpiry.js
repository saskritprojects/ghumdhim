import { expireStaleOffers } from '../services/offers/offerPricing.js';

export function startOfferExpiryJob() {
  const intervalMs = Math.max(
    60_000,
    Number(process.env.OFFER_EXPIRY_INTERVAL_MS) || 5 * 60_000
  );

  const tick = async () => {
    try {
      const count = await expireStaleOffers();
      if (count > 0) {
        console.log(`[offers] expired ${count} stale offer(s)`);
      }
    } catch (error) {
      console.warn('[offers] expiry sweep failed:', error.message);
    }
  };

  tick();
  setInterval(tick, intervalMs);
  console.log(
    `[offers] expiry sweep every ${Math.round(intervalMs / 60000)} min`
  );
}
