/**
 * Remove synthetic ML labels previously inserted by seedMlLabels.js.
 * Keeps real user reviews/wishlists that do not match the seeder comment patterns.
 */
import '../config/env.js';
import mongoose from 'mongoose';
import Review from '../models/Review.js';
import Wishlist from '../models/Wishlist.js';
import User from '../models/User.js';

const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/GhumDhim';

const SYNTHETIC_COMMENT_PATTERNS = [
  /Great destination match for/i,
  /Good hotel for .+ travel/i,
  /Guide specialization fits/i,
  /Activity matches/i,
  /Great match for .+ travel/i,
  /Not the best fit for my (interests|preferences)/i,
];

const SYNTHETIC_EMAILS = [
  'trekker@ghumdhim.com',
  'culture@ghumdhim.com',
  'wildlife@ghumdhim.com',
];

async function run() {
  try {
    await mongoose.connect(MONGO_URI, {
      dbName: 'GhumDhim',
      serverSelectionTimeoutMS: 15000,
    });

    const orComments = SYNTHETIC_COMMENT_PATTERNS.map((re) => ({
      comment: { $regex: re },
    }));

    const reviewDelete = await Review.deleteMany({ $or: orComments });
    console.log(`Deleted synthetic reviews: ${reviewDelete.deletedCount}`);

    const syntheticUsers = await User.find({
      email: { $in: SYNTHETIC_EMAILS },
    }).select('_id email');
    const syntheticIds = syntheticUsers.map((u) => u._id);

    if (syntheticIds.length) {
      const wl = await Wishlist.deleteMany({ tourist: { $in: syntheticIds } });
      const rv = await Review.deleteMany({ tourist: { $in: syntheticIds } });
      const us = await User.deleteMany({ _id: { $in: syntheticIds } });
      console.log(
        `Removed synthetic tourists=${us.deletedCount}, their wishlists=${wl.deletedCount}, reviews=${rv.deletedCount}`
      );
    }

    // Old seeder overwrote every tourist wishlist with synthetic items — clear them.
    const wlAll = await Wishlist.deleteMany({});
    console.log(`Cleared wishlists (were seeder-overwritten): ${wlAll.deletedCount}`);

    const remaining = await Review.aggregate([
      { $group: { _id: '$targetType', n: { $sum: 1 } } },
    ]);
    console.log(
      'Remaining reviews:',
      remaining.length
        ? remaining.map((x) => `${x._id}=${x.n}`).join(', ')
        : '(none)'
    );
  } catch (error) {
    console.error('cleanupSyntheticMlLabels failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close().catch(() => {});
  }
}

run();
