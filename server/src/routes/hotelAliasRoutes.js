import { Router } from 'express';
import Booking from '../models/Booking.js';
import { requireAuth, loadUser, requireRole } from '../utils/auth.js';
import { findOrCreateOwnHotel, findOwnHotel } from '../utils/ownerHotel.js';

const router = Router();
router.use(requireAuth, loadUser, requireRole('hotel'));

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

router.post('/rooms', async (req, res) => {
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

router.put('/rooms', async (req, res) => {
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

router.put('/rooms/:id', async (req, res) => {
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

router.delete('/rooms/:id', async (req, res) => {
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

    res.json({
      stats: {
        totalBookings: bookings.length,
        confirmed: confirmed.length,
        pending: bookings.filter((b) => b.status === 'pending').length,
        revenue: confirmed.reduce((s, b) => s + (b.totalAmount || 0), 0),
        rating: hotel.rating,
        rooms: hotel.rooms?.length || 0,
        roomPopularity,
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
    hotel.cancellationPolicy = {
      ...(hotel.cancellationPolicy?.toObject?.() ||
        hotel.cancellationPolicy ||
        {}),
      ...req.body,
    };
    await hotel.save();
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
