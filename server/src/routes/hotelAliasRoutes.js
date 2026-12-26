import { Router } from 'express';
import Booking from '../models/Booking.js';
import { requireAuth, loadUser, requireRole, blockWritesIfSuspended } from '../utils/auth.js';
import { isProviderKycReady } from '../utils/kyc.js';

function requireHotelKycReady(req, res, next) {
  if (!isProviderKycReady(req.user)) {
    return res.status(403).json({
      message:
        'Complete KYC Verify and wait for admin approval before adding rooms.',
      code: 'KYC_REQUIRED',
    });
  }
  return next();
}
import { findOrCreateOwnHotel, findOwnHotel } from '../utils/ownerHotel.js';
import { hotelOccupancyRate } from '../services/booking/occupancy.js';
import CancellationPolicy, {
  sanitizeCancellationPolicy,
} from '../models/CancellationPolicy.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('hotel'), blockWritesIfSuspended);

router.get('/bookings', async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id);
    const filter = hotel
      ? { $or: [{ provider: req.user._id }, { hotel: hotel._id }] }
      : { provider: req.user._id };
    const items = await Booking.find(filter)
      .populate('tourist', 'name email phone')
      .populate('hotel', 'name')
      .sort({ createdAt: -1 })
      .lean();
    res.json({ items });
  } catch {
    res.status(500).json({ message: 'Could not load bookings' });
  }
});

router.get('/rooms', async (req, res) => {
  try {
    const hotel = await findOrCreateOwnHotel(req.user);
    res.json({ rooms: hotel.rooms || [], hotel });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Could not load rooms' });
  }
});

router.post('/rooms', requireHotelKycReady, async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id);
    if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
    hotel.rooms.push(req.body);
    await hotel.save();
    res.status(201).json({ rooms: hotel.rooms, hotel });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Create failed' });
  }
});

router.put('/rooms', requireHotelKycReady, async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id);
    if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
    if (Array.isArray(req.body.rooms)) hotel.rooms = req.body.rooms;
    else if (req.body.name) hotel.rooms.push(req.body);
    await hotel.save();
    res.json({ rooms: hotel.rooms, hotel });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

router.put('/rooms/:id', requireHotelKycReady, async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id);
    if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
    const room = hotel.rooms.id(req.params.id);
    if (!room) return res.status(404).json({ message: 'Room not found' });
    const fields = [
      'name',
      'type',
      'pricePerNight',
      'capacity',
      'amenities',
      'images',
      'totalCount',
      'blockedDates',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) room[f] = req.body[f];
    }
    await hotel.save();
    res.json({ room, rooms: hotel.rooms, hotel });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Update failed' });
  }
});

router.delete('/rooms/:id', requireHotelKycReady, async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id);
    if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
    hotel.rooms = hotel.rooms.filter((r) => String(r._id) !== req.params.id);
    await hotel.save();
    res.json({ rooms: hotel.rooms });
  } catch {
    res.status(500).json({ message: 'Delete failed' });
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
    const roomMap = new Map();
    for (const b of bookings) {
      let name = b.roomName;
      if (!name && b.roomId && hotel.rooms?.length) {
        const room = hotel.rooms.id
          ? hotel.rooms.id(b.roomId)
          : hotel.rooms.find((r) => String(r._id) === String(b.roomId));
        name = room?.name || 'Unknown room';
      }
      name = name || 'Unspecified';
      roomMap.set(name, (roomMap.get(name) || 0) + 1);
    }
    const roomPopularity = [...roomMap.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    const monthly = await Booking.aggregate([
      { $match: { hotel: hotel._id } },
      {
        $group: {
          _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } },
          count: { $sum: 1 },
          revenue: { $sum: '$totalAmount' },
        },
      },
      { $sort: { '_id.y': -1, '_id.m': -1 } },
      { $limit: 6 },
    ]);

    const occupancy = hotelOccupancyRate(hotel, bookings);

    res.json({
      stats: {
        totalBookings: bookings.length,
        confirmed: confirmed.length,
        completed: bookings.filter((b) => b.status === 'completed').length,
        pending: bookings.filter((b) => b.status === 'pending').length,
        revenue: confirmed.reduce((s, b) => s + (b.totalAmount || 0), 0),
        rating: hotel.rating,
        rooms: hotel.rooms?.length || 0,
        occupancy,
        roomPopularity,
        monthly: monthly.reverse(),
      },
    });
  } catch {
    res.status(500).json({ message: 'Analytics failed' });
  }
});

router.get('/policy', async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id);
    res.json({ cancellationPolicy: hotel?.cancellationPolicy || {} });
  } catch {
    res.status(500).json({ message: 'Could not load policy' });
  }
});

router.put('/policy', async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id);
    if (!hotel) return res.status(404).json({ message: 'Hotel not found' });
    hotel.cancellationPolicy = sanitizeCancellationPolicy(req.body);
    await hotel.save();
    await CancellationPolicy.findOneAndUpdate(
      { owner: req.user._id, appliesTo: 'hotel' },
      {
        owner: req.user._id,
        appliesTo: 'hotel',
        ...(hotel.cancellationPolicy.toObject?.() || hotel.cancellationPolicy),
        isActive: true,
      },
      { upsert: true, new: true }
    );
    res.json({
      message: 'Policy saved',
      cancellationPolicy: hotel.cancellationPolicy,
    });
  } catch (error) {
    res.status(500).json({ message: error.message || 'Policy save failed' });
  }
});

router.get('/me', async (req, res) => {
  try {
    const hotel = await findOwnHotel(req.user._id);
    res.json({ hotel, verificationStatus: req.user.verificationStatus });
  } catch {
    res.status(500).json({ message: 'Could not load hotel' });
  }
});

export default router;
