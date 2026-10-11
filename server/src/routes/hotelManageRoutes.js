import { Router } from 'express';
import Booking from '../models/Booking.js';
import CancellationPolicy from '../models/CancellationPolicy.js';
import { requireAuth, loadUser, requireRole } from '../utils/auth.js';
import { findOrCreateOwnHotel, findOwnHotel } from '../utils/ownerHotel.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('hotel'));

router.get('/me', async (req, res) => {
  try {
    const hotel = await findOrCreateOwnHotel(req.user);
    res.json({ hotel, verificationStatus: req.user.verificationStatus });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load hotel' });
  }
});

router.put('/me', async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id);
    if (!hotel) return res.status(404).json({ message: 'Hotel profile not found' });
    const fields = [
      'name',
      'destination',
      'location',
      'description',
      'about',
      'image',
      'gallery',
      'pricePerNight',
      'stars',
      'propertyType',
      'amenities',
      'highlights',
      'latitude',
      'longitude',
      'cancellationPolicy',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) hotel[f] = req.body[f];
    }
    await hotel.save();
    res.json({ message: 'Hotel updated', hotel });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

router.put('/me/rooms', async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id);
    if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
    if (!Array.isArray(req.body.rooms)) {
      return res.status(400).json({ message: 'rooms array required' });
    }
    hotel.rooms = req.body.rooms;
    await hotel.save();
    res.json({ message: 'Rooms updated', hotel });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Rooms update failed' });
  }
});

router.get('/analytics', async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id);
    if (!hotel) return res.json({ stats: {} });
    const bookings = await Booking.find({ hotel: hotel._id });
    const confirmed = bookings.filter((b) =>
      ['confirmed', 'checked_in', 'completed'].includes(b.status)
    );
    const revenue = confirmed.reduce((s, b) => s + (b.totalAmount || 0), 0);
    res.json({
      stats: {
        totalBookings: bookings.length,
        confirmed: confirmed.length,
        pending: bookings.filter((b) => b.status === 'pending').length,
        revenue,
        rating: hotel.rating,
        rooms: hotel.rooms?.length || 0,
      },
    });
  } catch {
    res.status(500).json({ message: 'Analytics failed' });
  }
});

router.put('/policy', async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id);
    if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
    hotel.cancellationPolicy = {
      ...hotel.cancellationPolicy?.toObject?.() || hotel.cancellationPolicy || {},
      ...req.body,
    };
    await hotel.save();
    await CancellationPolicy.findOneAndUpdate(
      { owner: req.user._id, appliesTo: 'hotel' },
      {
        owner: req.user._id,
        appliesTo: 'hotel',
        ...hotel.cancellationPolicy,
        isActive: true,
      },
      { upsert: true, new: true }
    );
    res.json({ message: 'Policy saved', cancellationPolicy: hotel.cancellationPolicy });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Policy save failed' });
  }
});

export default router;
