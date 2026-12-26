import HotelOffer from '../../models/HotelOffer.js';
import User from '../../models/User.js';
import Notification from '../../models/Notification.js';
import { findOwnHotel } from '../../utils/ownerHotel.js';
import {
  appendOfferHistory,
  discountPriceFromPercent,
  expireStaleOffers,
  findBlockingOffer,
  isOfferExpired,
  roundMoney,
  serializeOffer,
  validateAdminFee,
  validateDiscountPercent,
  validateOfferTill,
} from './offerPricing.js';
import { publishOfferChange } from './offerEvents.js';

function findRoom(hotel, roomId) {
  return (hotel.rooms || []).find(
    (room) => String(room._id) === String(roomId)
  );
}

async function notifyAdmins(payload) {
  const admins = await User.find({ role: 'admin' }).select('_id').lean();
  await Promise.all(
    admins.map((admin) =>
      Notification.notify(admin._id, {
        ...payload,
        type: 'offer',
        link: payload.link || '/admin/hotel-offers',
      })
    )
  );
}

export async function createHotelOfferRequest({
  owner,
  roomId,
  requestedPercent,
  hotelNote = '',
}) {
  await expireStaleOffers();
  const pctCheck = validateDiscountPercent(requestedPercent);
  if (!pctCheck.ok) {
    const error = new Error(pctCheck.message);
    error.status = 400;
    throw error;
  }

  const hotel = await findOwnHotel(owner._id || owner);
  if (!hotel) {
    const error = new Error('Hotel profile not found');
    error.status = 404;
    throw error;
  }

  const room = findRoom(hotel, roomId);
  if (!room) {
    const error = new Error('Room not found on your hotel');
    error.status = 404;
    throw error;
  }

  const blocking = await findBlockingOffer(hotel._id, room._id);
  if (blocking) {
    const error = new Error(
      'This room already has an active or pending offer. Cancel or wait for it to finish first.'
    );
    error.status = 409;
    throw error;
  }

  const originalPrice = roundMoney(room.pricePerNight);
  if (originalPrice <= 0) {
    const error = new Error('Room price must be greater than zero');
    error.status = 400;
    throw error;
  }

  const requestedPrice = discountPriceFromPercent(
    originalPrice,
    pctCheck.percent
  );

  const offer = new HotelOffer({
    hotel: hotel._id,
    owner: owner._id || owner,
    roomId: room._id,
    roomName: room.name || '',
    roomType: room.type || '',
    originalPrice,
    requestedPercent: pctCheck.percent,
    requestedPrice,
    hotelNote: String(hotelNote || '').slice(0, 500),
    status: 'pending_admin_review',
    history: [],
  });
  appendOfferHistory(offer, {
    actor: owner,
    actorRole: 'hotel',
    toStatus: 'pending_admin_review',
    note: hotelNote || 'Offer request submitted',
    meta: {
      requestedPercent: pctCheck.percent,
      requestedPrice,
      originalPrice,
    },
  });
  await offer.save();
  await publishOfferChange(offer);

  try {
    await notifyAdmins({
      title: 'Hotel offer request',
      message: `${hotel.name} requested ${pctCheck.percent}% off ${room.name}`,
      link: `/admin/hotel-offers?id=${offer._id}`,
      meta: { offerId: String(offer._id) },
    });
  } catch {
    /* non-blocking */
  }

  return offer;
}

export async function adminApproveOffer({
  offerId,
  admin,
  approvedPercent,
  approvedPrice,
  adminFee,
  offerTill,
  adminNote = '',
}) {
  await expireStaleOffers();
  const offer = await HotelOffer.findById(offerId);
  if (!offer) {
    const error = new Error('Offer not found');
    error.status = 404;
    throw error;
  }
  if (offer.status !== 'pending_admin_review') {
    const error = new Error('Only pending offers can be approved');
    error.status = 400;
    throw error;
  }

  let percent = approvedPercent;
  let price = approvedPrice;
  if (percent != null && percent !== '') {
    const pctCheck = validateDiscountPercent(percent);
    if (!pctCheck.ok) {
      const error = new Error(pctCheck.message);
      error.status = 400;
      throw error;
    }
    percent = pctCheck.percent;
    price = discountPriceFromPercent(offer.originalPrice, percent);
  } else if (price != null && price !== '') {
    price = roundMoney(price);
    if (price <= 0 || price >= offer.originalPrice) {
      const error = new Error(
        'Final offer price must be lower than the original room price'
      );
      error.status = 400;
      throw error;
    }
    percent = Math.round(
      ((offer.originalPrice - price) / offer.originalPrice) * 10000
    ) / 100;
    const pctCheck = validateDiscountPercent(percent);
    if (!pctCheck.ok) {
      const error = new Error(pctCheck.message);
      error.status = 400;
      throw error;
    }
    percent = pctCheck.percent;
    price = discountPriceFromPercent(offer.originalPrice, percent);
  } else {
    const error = new Error('Provide an approved percentage or final price');
    error.status = 400;
    throw error;
  }

  const feeCheck = validateAdminFee(adminFee);
  if (!feeCheck.ok) {
    const error = new Error(feeCheck.message);
    error.status = 400;
    throw error;
  }
  const tillCheck = validateOfferTill(offerTill);
  if (!tillCheck.ok) {
    const error = new Error(tillCheck.message);
    error.status = 400;
    throw error;
  }

  offer.approvedPercent = percent;
  offer.approvedPrice = price;
  offer.adminFee = feeCheck.fee;
  offer.offerTill = tillCheck.offerTill;
  offer.adminNote = String(adminNote || '').slice(0, 800);
  offer.reviewedBy = admin._id || admin;
  offer.reviewedAt = new Date();
  // Keep admin_approved briefly in history, then move to awaiting acceptance.
  appendOfferHistory(offer, {
    actor: admin,
    actorRole: 'admin',
    toStatus: 'admin_approved',
    note: adminNote || 'Admin approved offer terms',
    meta: {
      approvedPercent: percent,
      approvedPrice: price,
      adminFee: feeCheck.fee,
      offerTill: tillCheck.offerTill,
    },
  });
  appendOfferHistory(offer, {
    actor: admin,
    actorRole: 'admin',
    toStatus: 'awaiting_hotel_acceptance',
    note: 'Awaiting hotel acceptance and fee payment',
  });
  await offer.save();
  await publishOfferChange(offer);

  try {
    await Notification.notify(offer.owner, {
      title: 'Offer approved — accept & pay',
      message: `Admin approved ${percent}% off ${offer.roomName}. Fee NPR ${feeCheck.fee.toLocaleString()}.`,
      type: 'offer',
      link: `/hotel/offers?id=${offer._id}`,
      meta: { offerId: String(offer._id) },
    });
  } catch {
    /* non-blocking */
  }

  return offer;
}

export async function adminDeclineOffer({ offerId, admin, adminNote = '' }) {
  const offer = await HotelOffer.findById(offerId);
  if (!offer) {
    const error = new Error('Offer not found');
    error.status = 404;
    throw error;
  }
  if (offer.status !== 'pending_admin_review') {
    const error = new Error('Only pending offers can be declined by admin');
    error.status = 400;
    throw error;
  }
  offer.adminNote = String(adminNote || '').slice(0, 800);
  offer.reviewedBy = admin._id || admin;
  offer.reviewedAt = new Date();
  offer.declinedAt = new Date();
  appendOfferHistory(offer, {
    actor: admin,
    actorRole: 'admin',
    toStatus: 'declined',
    note: adminNote || 'Admin declined offer request',
  });
  await offer.save();
  await publishOfferChange(offer);

  try {
    await Notification.notify(offer.owner, {
      title: 'Offer declined',
      message: `Your offer for ${offer.roomName} was declined by admin.`,
      type: 'offer',
      link: `/hotel/offers?id=${offer._id}`,
      meta: { offerId: String(offer._id) },
    });
  } catch {
    /* non-blocking */
  }
  return offer;
}

export async function hotelDeclineOffer({ offerId, owner, hotelNote = '' }) {
  const offer = await HotelOffer.findOne({
    _id: offerId,
    owner: owner._id || owner,
  });
  if (!offer) {
    const error = new Error('Offer not found');
    error.status = 404;
    throw error;
  }
  if (
    !['awaiting_hotel_acceptance', 'payment_failed', 'admin_approved'].includes(
      offer.status
    )
  ) {
    const error = new Error('This offer cannot be declined now');
    error.status = 400;
    throw error;
  }
  offer.hotelNote = String(hotelNote || '').slice(0, 500);
  offer.declinedAt = new Date();
  appendOfferHistory(offer, {
    actor: owner,
    actorRole: 'hotel',
    toStatus: 'declined',
    note: hotelNote || 'Hotel declined approved offer',
  });
  await offer.save();
  await publishOfferChange(offer);
  return offer;
}

export async function cancelOffer({ offerId, actor, actorRole, note = '' }) {
  const filter = { _id: offerId };
  if (actorRole === 'hotel') filter.owner = actor._id || actor;
  const offer = await HotelOffer.findOne(filter);
  if (!offer) {
    const error = new Error('Offer not found');
    error.status = 404;
    throw error;
  }
  if (['expired', 'cancelled', 'declined'].includes(offer.status)) {
    const error = new Error('Offer is already closed');
    error.status = 400;
    throw error;
  }
  if (offer.status === 'active' && actorRole === 'hotel') {
    // Hotels may cancel their own live offer.
  } else if (
    actorRole === 'hotel' &&
    !['pending_admin_review', 'awaiting_hotel_acceptance', 'payment_failed'].includes(
      offer.status
    )
  ) {
    const error = new Error('You cannot cancel this offer in its current state');
    error.status = 400;
    throw error;
  }

  offer.cancelledAt = new Date();
  offer.cancelledByRole = actorRole;
  appendOfferHistory(offer, {
    actor,
    actorRole,
    toStatus: 'cancelled',
    note: note || 'Offer cancelled',
  });
  await offer.save();
  await publishOfferChange(offer);

  if (actorRole === 'admin') {
    try {
      await Notification.notify(offer.owner, {
        title: 'Offer cancelled',
        message: `Offer for ${offer.roomName} was cancelled.`,
        type: 'offer',
        link: `/hotel/offers?id=${offer._id}`,
      });
    } catch {
      /* non-blocking */
    }
  }
  return offer;
}

export async function markOfferPaymentFailed(offer, attempt, note = '') {
  if (!offer || offer.status === 'active') return offer;
  appendOfferHistory(offer, {
    actorRole: 'system',
    toStatus: 'payment_failed',
    note: note || 'Offer administration fee payment failed',
    meta: { attemptId: attempt?._id ? String(attempt._id) : null },
  });
  offer.paymentAttempt = attempt?._id || offer.paymentAttempt;
  await offer.save();
  await publishOfferChange(offer);
  try {
    await Notification.notify(offer.owner, {
      title: 'Offer payment failed',
      message: `Fee payment for ${offer.roomName} failed. You can retry or decline.`,
      type: 'offer',
      link: `/hotel/offers?id=${offer._id}`,
    });
  } catch {
    /* non-blocking */
  }
  return offer;
}

export async function activateOfferAfterFeePayment(offer, attempt, paidAmount) {
  const fresh = await HotelOffer.findOneAndUpdate(
    {
      _id: offer._id,
      status: { $in: ['awaiting_hotel_acceptance', 'payment_failed'] },
    },
    {
      $set: {
        status: 'active',
        activatedAt: new Date(),
        acceptedAt: offer.acceptedAt || new Date(),
        paidFeeAmount: paidAmount,
        paidFeeAt: new Date(),
        paymentAttempt: attempt._id,
      },
      $push: {
        history: {
          at: new Date(),
          actor: offer.owner,
          actorRole: 'hotel',
          fromStatus: offer.status,
          toStatus: 'active',
          note: 'Administration fee paid — offer is now live',
          meta: {
            paidFeeAmount: paidAmount,
            attemptId: String(attempt._id),
          },
        },
      },
    },
    { new: true }
  );

  if (!fresh) {
    // Already active or wrong state — idempotent success if already active.
    const current = await HotelOffer.findById(offer._id);
    if (current?.status === 'active') return current;
    const error = new Error('Offer could not be activated');
    error.status = 400;
    throw error;
  }

  await publishOfferChange(fresh);

  try {
    await Notification.notify(fresh.owner, {
      title: 'Offer is live',
      message: `${fresh.approvedPercent}% off ${fresh.roomName} is now visible to travellers.`,
      type: 'offer',
      link: `/hotel/offers?id=${fresh._id}`,
    });
    await notifyAdmins({
      title: 'Hotel offer activated',
      message: `${fresh.roomName} offer is active until ${new Date(
        fresh.offerTill
      ).toLocaleString()}`,
      link: `/admin/hotel-offers?id=${fresh._id}`,
    });
  } catch {
    /* non-blocking */
  }

  return fresh;
}

export async function ensureOfferFresh(offer) {
  if (!offer) return null;
  if (offer.status === 'active' && isOfferExpired(offer)) {
    appendOfferHistory(offer, {
      actorRole: 'system',
      toStatus: 'expired',
      note: 'Offer Till elapsed',
    });
    offer.expiredAt = new Date();
    await offer.save();
    await publishOfferChange(offer);
  }
  return offer;
}

export { serializeOffer, expireStaleOffers, findRoom };
