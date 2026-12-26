import { Router } from 'express';
import { requireAuth, loadUser, requireRole, blockWritesIfSuspended } from '../utils/auth.js';
import HotelOffer from '../models/HotelOffer.js';
import {
  expireStaleOffers,
  serializeOffer,
} from '../services/offers/offerPricing.js';
import {
  cancelOffer,
  createHotelOfferRequest,
  ensureOfferFresh,
  hotelDeclineOffer,
} from '../services/offers/offerWorkflow.js';
import { initiateKhaltiPaymentForOfferFee } from '../services/paymentService.js';
import { findOwnHotel } from '../utils/ownerHotel.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('hotel'), blockWritesIfSuspended);

router.get('/rooms', async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id).lean();
    if (!hotel) return res.status(404).json({ message: 'Hotel profile not found' });
    res.json({
      hotel: {
        _id: hotel._id,
        name: hotel.name,
        listingStatus: hotel.listingStatus,
        verified: hotel.verified,
      },
      rooms: (hotel.rooms || []).map((room) => ({
        _id: room._id,
        name: room.name,
        type: room.type,
        pricePerNight: room.pricePerNight,
        capacity: room.capacity,
        totalCount: room.totalCount,
      })),
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load rooms' });
  }
});

router.get('/', async (req, res) => {
  try {
    await expireStaleOffers();
    const status = String(req.query.status || '').trim();
    const filter = { owner: req.user._id };
    if (status) filter.status = status;
    const items = await HotelOffer.find(filter)
      .populate('hotel', 'name slug')
      .sort({ updatedAt: -1 })
      .lean();
    for (const item of items) {
      if (item.status === 'active') {
        const doc = await HotelOffer.findById(item._id);
        if (doc) await ensureOfferFresh(doc);
      }
    }
    const refreshed = await HotelOffer.find(filter)
      .populate('hotel', 'name slug')
      .sort({ updatedAt: -1 })
      .lean();
    res.json({ items: refreshed.map(serializeOffer) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load offers' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    await expireStaleOffers();
    let offer = await HotelOffer.findOne({
      _id: req.params.id,
      owner: req.user._id,
    }).populate('hotel', 'name slug');
    if (!offer) return res.status(404).json({ message: 'Offer not found' });
    offer = await ensureOfferFresh(offer);
    res.json({ offer: serializeOffer(offer) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load offer' });
  }
});

router.post('/', async (req, res) => {
  try {
    const offer = await createHotelOfferRequest({
      owner: req.user,
      roomId: req.body.roomId,
      requestedPercent: req.body.requestedPercent,
      hotelNote: req.body.note || req.body.hotelNote || '',
    });
    res.status(201).json({
      message: 'Offer request submitted for admin review',
      offer: serializeOffer(offer),
    });
  } catch (error) {
    res.status(error.status || 500).json({
      message: error.message || 'Could not create offer request',
    });
  }
});

router.post('/:id/decline', async (req, res) => {
  try {
    const offer = await hotelDeclineOffer({
      offerId: req.params.id,
      owner: req.user,
      hotelNote: req.body.note || '',
    });
    res.json({ message: 'Offer declined', offer: serializeOffer(offer) });
  } catch (error) {
    res.status(error.status || 500).json({
      message: error.message || 'Could not decline offer',
    });
  }
});

router.post('/:id/cancel', async (req, res) => {
  try {
    const offer = await cancelOffer({
      offerId: req.params.id,
      actor: req.user,
      actorRole: 'hotel',
      note: req.body.note || '',
    });
    res.json({ message: 'Offer cancelled', offer: serializeOffer(offer) });
  } catch (error) {
    res.status(error.status || 500).json({
      message: error.message || 'Could not cancel offer',
    });
  }
});

router.post('/:id/accept-pay', async (req, res) => {
  try {
    await expireStaleOffers();
    const offer = await HotelOffer.findOne({
      _id: req.params.id,
      owner: req.user._id,
    });
    if (!offer) return res.status(404).json({ message: 'Offer not found' });
    await ensureOfferFresh(offer);
    if (
      !['awaiting_hotel_acceptance', 'payment_failed', 'admin_approved'].includes(
        offer.status
      )
    ) {
      return res.status(400).json({
        message: 'Offer is not ready for acceptance and payment',
      });
    }
    if (!offer.adminFee || offer.adminFee < 10) {
      return res.status(400).json({ message: 'Administration fee is not set' });
    }
    if (!offer.offerTill || new Date(offer.offerTill) <= new Date()) {
      return res.status(400).json({ message: 'Offer Till has expired' });
    }

    const result = await initiateKhaltiPaymentForOfferFee(offer, req.user);
    res.json({
      message: 'Redirect to Khalti to pay the offer administration fee',
      gateway: 'khalti',
      purpose: 'offer_admin_fee',
      attemptId: result.attempt._id,
      paymentUrl: result.paymentUrl,
      pidx: result.pidx,
      amount: result.attempt.amount,
      offer: serializeOffer(result.offer),
    });
  } catch (error) {
    console.error('Offer accept-pay failed:', error);
    res.status(error.status || 500).json({
      message: error.message || 'Could not start offer fee payment',
      details: error.data || undefined,
    });
  }
});

export default router;
