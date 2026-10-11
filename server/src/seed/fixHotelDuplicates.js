import '../config/env.js';
import mongoose from 'mongoose';
import Hotel from '../models/Hotel.js';
import User from '../models/User.js';
import Booking from '../models/Booking.js';
import Conversation from '../models/Conversation.js';
import HotelOffer from '../models/HotelOffer.js';
import Package from '../models/Package.js';
import PaymentAttempt from '../models/PaymentAttempt.js';
import Review from '../models/Review.js';

const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/GhumDhim';

const DEMO_HOTEL_EMAIL = 'hotel@ghumdhim.com';
const AUTO_SLUG_RE = /^hotel-[a-f\d]{6}-/i;

const roomKey = (room) =>
  [
    String(room.name || '').trim().toLowerCase(),
    String(room.type || '').trim().toLowerCase(),
    Number(room.pricePerNight) || 0,
  ].join('|');

const mergeStrings = (base = [], extra = []) => {
  const out = [...base];
  for (const item of extra) if (item && !out.includes(item)) out.push(item);
  return out;
};

/** The listing a hotel owner actually works in: most rooms wins, then most recent. */
function pickPrimary(hotels) {
  return [...hotels].sort((a, b) => {
    const rooms = (b.rooms?.length || 0) - (a.rooms?.length || 0);
    if (rooms !== 0) return rooms;
    return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
  })[0];
}

/**
 * Repairs hotel data so every real hotel account works in one listing:
 *  - auto-created listings (slug `hotel-<userid>-...`) are returned to their user
 *  - the owner's extra auto-created listings are merged into their main one
 * Seeded catalog hotels belong to the demo account by design and are left alone.
 */
async function run() {
  await mongoose.connect(MONGO_URI, {
    dbName: 'GhumDhim',
    serverSelectionTimeoutMS: 15000,
  });
  console.log(`MongoDB connected → ${mongoose.connection.name}`);

  const demoOwner = await User.findOne({ email: DEMO_HOTEL_EMAIL }).select('_id');

  // 1. Auto-created listings carry the real owner id in their slug. Restore it.
  const autoCreated = await Hotel.find({ slug: AUTO_SLUG_RE });
  for (const hotel of autoCreated) {
    if (demoOwner && String(hotel.owner) !== String(demoOwner._id)) continue;

    const suffix = hotel.slug.split('-')[1];
    const realOwner = await User.findOne({
      role: 'hotel',
      email: { $ne: DEMO_HOTEL_EMAIL },
      $expr: { $eq: [{ $substrCP: [{ $toString: '$_id' }, 18, 6] }, suffix] },
    });
    if (!realOwner) continue;

    hotel.owner = realOwner._id;
    await hotel.save();
    console.log(`Restored ${hotel.slug} → ${realOwner.email}`);
  }

  // 2. Collapse an owner's extra auto-created listings into their main one.
  const owners = await Hotel.distinct('owner', {
    slug: AUTO_SLUG_RE,
    owner: { $ne: null },
  });

  for (const ownerId of owners) {
    if (demoOwner && String(ownerId) === String(demoOwner._id)) continue;

    const listings = await Hotel.find({ owner: ownerId });
    if (listings.length < 2) continue;

    const keep = pickPrimary(listings);
    const extras = listings.filter((h) => String(h._id) !== String(keep._id));
    const seen = new Set((keep.rooms || []).map(roomKey));

    for (const extra of extras) {
      for (const room of extra.rooms || []) {
        if (seen.has(roomKey(room))) continue;
        seen.add(roomKey(room));
        keep.rooms.push(room.toObject ? room.toObject() : room);
      }
      keep.gallery = mergeStrings(keep.gallery, extra.gallery);
      keep.amenities = mergeStrings(keep.amenities, extra.amenities);
      keep.highlights = mergeStrings(keep.highlights, extra.highlights);
      if (!keep.about && extra.about) keep.about = extra.about;
    }
    await keep.save();

    const extraIds = extras.map((h) => h._id);
    await Promise.all([
      Booking.updateMany({ hotel: { $in: extraIds } }, { $set: { hotel: keep._id } }),
      HotelOffer.updateMany({ hotel: { $in: extraIds } }, { $set: { hotel: keep._id } }),
      PaymentAttempt.updateMany({ hotel: { $in: extraIds } }, { $set: { hotel: keep._id } }),
      Conversation.updateMany({ hotel: { $in: extraIds } }, { $set: { hotel: keep._id } }),
      Package.updateMany({ hotelRef: { $in: extraIds } }, { $set: { hotelRef: keep._id } }),
      Review.updateMany(
        { targetType: 'hotel', targetId: { $in: extraIds } },
        { $set: { targetId: keep._id } }
      ).catch(() => {}),
    ]);

    const { deletedCount } = await Hotel.deleteMany({ _id: { $in: extraIds } });
    console.log(
      `Owner ${ownerId}: kept ${keep.slug} (${keep.rooms.length} rooms), removed ${deletedCount} duplicate listing(s)`
    );
  }

  // 3. Report the final state for real hotel accounts.
  const remaining = await Hotel.aggregate([
    { $match: { slug: AUTO_SLUG_RE, owner: { $ne: null } } },
    { $group: { _id: '$owner', count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);
  console.log(
    remaining.length
      ? `Still duplicated owners: ${remaining.length}`
      : 'Every hotel account now works in exactly one listing.'
  );

  await mongoose.connection.close();
}

run().catch(async (error) => {
  console.error('Cleanup failed:', error.message);
  process.exitCode = 1;
  await mongoose.connection.close().catch(() => {});
});
