/**
 * Report real Mongo interaction labels for ML (does NOT invent reviews/wishlists).
 * Train only from authentic user wishlists + reviews already in the database.
 */
import '../config/env.js';
import mongoose from 'mongoose';
import Review from '../models/Review.js';
import Wishlist from '../models/Wishlist.js';
import User from '../models/User.js';

const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/GhumDhim';

async function run() {
  try {
    await mongoose.connect(MONGO_URI, {
      dbName: 'GhumDhim',
      serverSelectionTimeoutMS: 15000,
    });

    const tourists = await User.countDocuments({ role: 'tourist' });
    const wishlists = await Wishlist.countDocuments({});
    const reviewsByType = await Review.aggregate([
      { $group: { _id: '$targetType', n: { $sum: 1 } } },
    ]);

    console.log('ML label source: real Mongo data only (no synthetic seeding).');
    console.log(`Tourists: ${tourists}`);
    console.log(`Wishlists: ${wishlists}`);
    console.log(
      'Reviews:',
      reviewsByType.length
        ? reviewsByType.map((x) => `${x._id}=${x.n}`).join(', ')
        : '(none yet)'
    );
    console.log(
      'Tip: users create labels via wishlist + review APIs; then run npm run ml:dataset / ml:entities / ml:train.'
    );
  } catch (error) {
    console.error('mlLabelStatus failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close().catch(() => {});
  }
}

run();
