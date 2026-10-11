import '../config/env.js';
import mongoose from 'mongoose';
import Guide from '../models/Guide.js';
import User from '../models/User.js';
import Booking from '../models/Booking.js';
import Review from '../models/Review.js';

const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/GhumDhim';

const SYNTHETIC_DOMAIN = '@guides.ghumdhim.com';
const AUTO_SLUG_RE = /^guide-[a-f\d]{6}(-|$)/i;

/**
 * Repairs guide data so every guide account owns exactly one listing:
 *  - auto-created listings (slug `guide-<userid>-...`) are returned to their user
 *  - extra listings per owner are merged into the oldest one
 *  - synthetic seed accounts left without a listing are removed
 */
async function run() {
  await mongoose.connect(MONGO_URI, {
    dbName: 'GhumDhim',
    serverSelectionTimeoutMS: 15000,
  });
  console.log(`MongoDB connected → ${mongoose.connection.name}`);

  // 1. Auto-created listings carry the real owner id in their slug. Restore it.
  const autoCreated = await Guide.find({ slug: AUTO_SLUG_RE });
  for (const guide of autoCreated) {
    const suffix = guide.slug.split('-')[1];
    const owner = await User.findById(guide.owner);
    if (owner && !owner.email.endsWith(SYNTHETIC_DOMAIN)) continue;

    const realOwner = await User.findOne({
      role: 'guide',
      email: { $not: new RegExp(`${SYNTHETIC_DOMAIN}$`) },
      $expr: {
        $eq: [{ $substrCP: [{ $toString: '$_id' }, 18, 6] }, suffix],
      },
    });
    if (realOwner) {
      guide.owner = realOwner._id;
      await guide.save();
      console.log(`Restored ${guide.slug} → ${realOwner.email}`);
    }
  }

  // 2. Collapse multiple listings per owner into the oldest listing.
  const grouped = await Guide.aggregate([
    { $match: { owner: { $ne: null } } },
    { $sort: { createdAt: 1 } },
    { $group: { _id: '$owner', ids: { $push: '$_id' }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);

  for (const group of grouped) {
    const [keepId, ...extraIds] = group.ids;
    await Booking.updateMany(
      { guide: { $in: extraIds } },
      { $set: { guide: keepId } }
    );
    await Review.updateMany(
      { targetType: 'guide', targetId: { $in: extraIds } },
      { $set: { targetId: keepId } }
    ).catch(() => {});
    const { deletedCount } = await Guide.deleteMany({ _id: { $in: extraIds } });
    console.log(
      `Owner ${group._id}: kept ${keepId}, removed ${deletedCount} duplicate listing(s)`
    );
  }

  // 3. Drop synthetic seed accounts that no longer own a listing.
  const synthetic = await User.find({
    email: new RegExp(`${SYNTHETIC_DOMAIN}$`),
  });
  for (const user of synthetic) {
    const owns = await Guide.countDocuments({ owner: user._id });
    const hasBookings = await Booking.countDocuments({ provider: user._id });
    if (!owns && !hasBookings) {
      await User.deleteOne({ _id: user._id });
      console.log(`Removed unused seed account ${user.email}`);
    }
  }

  // 4. Report the final state.
  const remaining = await Guide.aggregate([
    { $match: { owner: { $ne: null } } },
    { $group: { _id: '$owner', count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);
  console.log(
    remaining.length
      ? `Still duplicated owners: ${remaining.length}`
      : 'Every guide account now owns exactly one listing.'
  );

  await mongoose.connection.close();
}

run().catch(async (error) => {
  console.error('Cleanup failed:', error.message);
  process.exitCode = 1;
  await mongoose.connection.close().catch(() => {});
});
