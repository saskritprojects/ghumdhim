import { Router } from 'express';
import { requireAuth, loadUser, requireRole } from '../utils/auth.js';
import HotelOffer, { OFFER_STATUSES } from '../models/HotelOffer.js';
import {
  expireStaleOffers,
  isAdminVisibleOffer,
  serializeOffer,
} from '../services/offers/offerPricing.js';
import {
  adminApproveOffer,
  adminDeclineOffer,
  cancelOffer,
  ensureOfferFresh,
} from '../services/offers/offerWorkflow.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('admin'));

router.get('/', async (req, res) => {
  try {
    await expireStaleOffers();
    const status = String(req.query.status || '').trim();
    const q = String(req.query.q || '').trim();
    const filter = {};
    if (status) filter.status = status;
    else if (req.query.queue === '1') {
      filter.status = {
        $in: ['pending_admin_review', 'awaiting_hotel_acceptance', 'active'],
      };
    }

    let items = await HotelOffer.find(filter)
      .populate('hotel', 'name slug destination location')
      .populate('owner', 'name email')
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();

    items = items.filter(isAdminVisibleOffer);

    if (q) {
      const needle = q.toLowerCase();
      items = items.filter((item) => {
        const hay = [
          item.roomName,
          item.hotel?.name,
          item.owner?.name,
          item.owner?.email,
          item.status,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return hay.includes(needle);
      });
    }

    const visibleOffers = (
      await HotelOffer.find({})
        .select('status cancelledByRole history')
        .lean()
    ).filter(isAdminVisibleOffer);
    const counts = Object.fromEntries(OFFER_STATUSES.map((key) => [key, 0]));
    visibleOffers.forEach((offer) => {
      if (counts[offer.status] != null) counts[offer.status] += 1;
    });

    res.json({
      items: items.map(serializeOffer),
      counts,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load offers' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    await expireStaleOffers();
    let offer = await HotelOffer.findById(req.params.id)
      .populate('hotel', 'name slug destination location rooms')
      .populate('owner', 'name email phone')
      .populate('reviewedBy', 'name email');
    if (!offer) return res.status(404).json({ message: 'Offer not found' });
    offer = await ensureOfferFresh(offer);
    if (!isAdminVisibleOffer(offer)) {
      return res.status(404).json({ message: 'Offer not found' });
    }
    res.json({ offer: serializeOffer(offer) });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load offer' });
  }
});

router.post('/:id/approve', async (req, res) => {
  try {
    const offer = await adminApproveOffer({
      offerId: req.params.id,
      admin: req.user,
      approvedPercent: req.body.approvedPercent,
      approvedPrice: req.body.approvedPrice,
      adminFee: req.body.adminFee,
      offerTill: req.body.offerTill,
      adminNote: req.body.note || req.body.adminNote || '',
    });
    res.json({
      message: 'Offer approved — awaiting hotel acceptance',
      offer: serializeOffer(offer),
    });
  } catch (error) {
    res.status(error.status || 500).json({
      message: error.message || 'Could not approve offer',
    });
  }
});

router.post('/:id/decline', async (req, res) => {
  try {
    const offer = await adminDeclineOffer({
      offerId: req.params.id,
      admin: req.user,
      adminNote: req.body.note || req.body.adminNote || '',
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
      actorRole: 'admin',
      note: req.body.note || '',
    });
    res.json({ message: 'Offer cancelled', offer: serializeOffer(offer) });
  } catch (error) {
    res.status(error.status || 500).json({
      message: error.message || 'Could not cancel offer',
    });
  }
});

export default router;
