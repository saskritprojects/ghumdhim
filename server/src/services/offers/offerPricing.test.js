import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOffersToHotel,
  buildPriceSnapshot,
  discountPriceFromPercent,
  isAdminVisibleOffer,
  isOfferExpired,
  offerCancelledByRole,
  percentFromPrices,
  publicOfferPricing,
  validateAdminFee,
  validateDiscountPercent,
  validateOfferTill,
} from './offerPricing.js';

describe('offer pricing helpers', () => {
  it('computes discounted prices and percentages', () => {
    assert.equal(discountPriceFromPercent(10000, 20), 8000);
    assert.equal(percentFromPrices(10000, 7500), 25);
  });

  it('validates discount bounds', () => {
    assert.equal(validateDiscountPercent(0).ok, false);
    assert.equal(validateDiscountPercent(96).ok, false);
    assert.equal(validateDiscountPercent(15).ok, true);
  });

  it('validates admin fee and offer till', () => {
    assert.equal(validateAdminFee(5).ok, false);
    assert.equal(validateAdminFee(500).ok, true);
    const past = validateOfferTill(new Date(Date.now() - 60_000));
    assert.equal(past.ok, false);
    const future = validateOfferTill(new Date(Date.now() + 86_400_000));
    assert.equal(future.ok, true);
  });

  it('only exposes active non-expired offers publicly', () => {
    const room = { pricePerNight: 10000 };
    const inactive = publicOfferPricing(room, {
      status: 'pending_admin_review',
      approvedPercent: 20,
      approvedPrice: 8000,
      originalPrice: 10000,
      offerTill: new Date(Date.now() + 86_400_000),
    });
    assert.equal(inactive.hasActiveOffer, false);
    assert.equal(inactive.effectivePrice, 10000);

    const active = publicOfferPricing(room, {
      _id: 'abc',
      status: 'active',
      approvedPercent: 20,
      approvedPrice: 8000,
      originalPrice: 10000,
      offerTill: new Date(Date.now() + 86_400_000),
    });
    assert.equal(active.hasActiveOffer, true);
    assert.equal(active.effectivePrice, 8000);
    assert.equal(active.discountPercentage, 20);
  });

  it('detects expiry and builds booking snapshots', () => {
    assert.equal(
      isOfferExpired({
        offerTill: new Date(Date.now() - 1000),
      }),
      true
    );
    const snap = buildPriceSnapshot({
      originalNightly: 10000,
      chargedNightly: 8000,
      discountPercentage: 20,
      offerId: 'offer1',
      nights: 3,
    });
    assert.equal(snap.totalCharged, 24000);
    assert.equal(snap.totalOriginal, 30000);
    assert.equal(snap.savings, 6000);
  });
});

describe('hotel card pricing', () => {
  const offerTill = new Date(Date.now() + 86_400_000);
  const activeOffer = (roomId, percent, originalPrice) => ({
    _id: `offer-${roomId}`,
    roomId,
    status: 'active',
    approvedPercent: percent,
    approvedPrice: discountPriceFromPercent(originalPrice, percent),
    originalPrice,
    offerTill,
  });

  it('quotes the discounted room so the badge and price describe one room', () => {
    const hotel = {
      pricePerNight: 5000,
      rooms: [
        { _id: 'r1', name: 'Standard', pricePerNight: 5000 },
        { _id: 'r2', name: 'Suite', pricePerNight: 1000000 },
      ],
    };
    const ctx = applyOffersToHotel(hotel, [activeOffer('r2', 48, 1000000)]);

    assert.equal(ctx.hotelPricing.originalPrice, 1000000);
    assert.equal(ctx.hotelPricing.effectivePrice, 520000);
    assert.equal(ctx.hotelPricing.discountPercentage, 48);
    assert.equal(ctx.hotelPricing.hasActiveOffer, true);
    // The cheapest bookable rate is untouched by the suite's deal.
    assert.equal(ctx.fromPrice, 5000);
  });

  it('leads with the deepest discount when several rooms are on offer', () => {
    const hotel = {
      pricePerNight: 8000,
      rooms: [
        { _id: 'r1', name: 'Standard', pricePerNight: 8000 },
        { _id: 'r2', name: 'Deluxe', pricePerNight: 12000 },
      ],
    };
    const ctx = applyOffersToHotel(hotel, [
      activeOffer('r1', 10, 8000),
      activeOffer('r2', 40, 12000),
    ]);

    assert.equal(ctx.hotelPricing.originalPrice, 12000);
    assert.equal(ctx.hotelPricing.effectivePrice, 7200);
    assert.equal(ctx.hotelPricing.discountPercentage, 40);
    assert.equal(ctx.fromPrice, 7200);
  });

  it('quotes the cheapest room when nothing is discounted', () => {
    const hotel = {
      pricePerNight: 8000,
      rooms: [
        { _id: 'r1', name: 'Standard', pricePerNight: 8000 },
        { _id: 'r2', name: 'Deluxe', pricePerNight: 12000 },
      ],
    };
    const ctx = applyOffersToHotel(hotel, []);

    assert.equal(ctx.fromPrice, 8000);
    assert.equal(ctx.hotelPricing.originalPrice, 8000);
    assert.equal(ctx.hotelPricing.discountPercentage, 0);
    assert.equal(ctx.hotelPricing.hasActiveOffer, false);
  });

  it('shows admin-cancelled offers and hides hotel self-cancels', () => {
    assert.equal(
      offerCancelledByRole({
        cancelledByRole: 'admin',
        history: [],
      }),
      'admin'
    );
    assert.equal(
      offerCancelledByRole({
        history: [
          { toStatus: 'pending_admin_review', actorRole: 'hotel' },
          { toStatus: 'cancelled', actorRole: 'hotel' },
        ],
      }),
      'hotel'
    );
    assert.equal(
      isAdminVisibleOffer({
        status: 'cancelled',
        history: [{ toStatus: 'cancelled', actorRole: 'admin' }],
      }),
      true
    );
    assert.equal(
      isAdminVisibleOffer({
        status: 'cancelled',
        cancelledByRole: 'hotel',
      }),
      false
    );
    assert.equal(isAdminVisibleOffer({ status: 'declined' }), true);
  });

  it('falls back to the hotel rate when there are no rooms', () => {
    const ctx = applyOffersToHotel({ pricePerNight: 4200, rooms: [] }, []);

    assert.equal(ctx.fromPrice, 4200);
    assert.equal(ctx.hotelPricing.hasActiveOffer, false);
    assert.equal(ctx.hotelPricing.offerTill, null);
  });
});
