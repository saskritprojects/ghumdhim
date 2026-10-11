/**
 * Bootstrap enough wishlist + review labels so the ML pipeline can train.
 * Uses existing tourists and catalog only (no fake tourist accounts).
 *
 * Run: npm run ml:bootstrap --prefix server
 * Then: npm run ml:pipeline (from repo root)
 */
import '../config/env.js';
import mongoose from 'mongoose';
import User from '../models/User.js';
import Destination from '../models/Destination.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Wishlist from '../models/Wishlist.js';
import Review from '../models/Review.js';

const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/GhumDhim';

const REVIEW_COMMENTS = [
  'Loved this place — scenery and vibe matched what I wanted.',
  'Solid choice for my trip style and budget.',
  'Would recommend to friends planning Nepal travel.',
  'Nice experience overall; a few spots felt crowded.',
  'Not quite my style, but still worth seeing once.',
];

function pick(arr, n, offset = 0) {
  if (!arr.length || n <= 0) return [];
  const out = [];
  for (let i = 0; i < n; i += 1) {
    out.push(arr[(offset + i) % arr.length]);
  }
  return out;
}

function ratingFor(i) {
  // Mix of likes (>=4) and weaker ratings for negative/neutral signal
  return [5, 4, 5, 3, 4, 2, 5, 4][i % 8];
}

async function upsertWishlist(touristId, itemsToAdd) {
  let list = await Wishlist.findOne({ tourist: touristId });
  if (!list) {
    list = await Wishlist.create({ tourist: touristId, items: [] });
  }
  const existing = new Set(
    list.items.map((it) => `${it.itemType}:${String(it.itemId)}`)
  );
  let added = 0;
  for (const item of itemsToAdd) {
    const key = `${item.itemType}:${String(item.itemId)}`;
    if (existing.has(key)) continue;
    list.items.push({
      itemType: item.itemType,
      itemId: item.itemId,
      addedAt: new Date(),
    });
    existing.add(key);
    added += 1;
  }
  if (added) await list.save();
  return added;
}

async function upsertReview(touristId, targetType, targetId, rating, comment) {
  const existing = await Review.findOne({
    tourist: touristId,
    targetType,
    targetId,
  });
  if (existing) return false;
  await Review.create({
    tourist: touristId,
    targetType,
    targetId,
    rating,
    comment,
  });
  return true;
}

async function run() {
  try {
    await mongoose.connect(MONGO_URI, {
      dbName: 'GhumDhim',
      serverSelectionTimeoutMS: 15000,
    });

    const tourists = await User.find({ role: 'tourist' }).select('_id name interests');
    const destinations = await Destination.find({}).select('_id name').lean();
    const hotels = await Hotel.find({}).select('_id name').lean();
    const guides = await Guide.find({}).select('_id name').lean();
    const activities = await Activity.find({}).select('_id name').lean();

    if (tourists.length < 1) {
      throw new Error('No tourists found. Run npm run seed --prefix server first.');
    }
    if (destinations.length < 2) {
      throw new Error('Need at least 2 destinations in the catalog.');
    }

    let wishlistAdds = 0;
    let reviewAdds = 0;

    for (let t = 0; t < tourists.length; t += 1) {
      const tourist = tourists[t];

      // Each tourist likes a few destinations (positives for y_like)
      const likedDests = pick(destinations, Math.min(3, destinations.length), t * 2);
      const likedHotels = pick(hotels, Math.min(2, hotels.length), t);
      const likedGuides = pick(guides, Math.min(2, guides.length), t);
      const likedActs = pick(activities, Math.min(2, activities.length), t);

      const items = [
        ...likedDests.map((d) => ({ itemType: 'destination', itemId: d._id })),
        ...likedHotels.map((h) => ({ itemType: 'hotel', itemId: h._id })),
        ...likedGuides.map((g) => ({ itemType: 'guide', itemId: g._id })),
        ...likedActs.map((a) => ({ itemType: 'activity', itemId: a._id })),
      ];
      wishlistAdds += await upsertWishlist(tourist._id, items);

      // Destination reviews: mostly positive, some weaker
      for (let i = 0; i < likedDests.length; i += 1) {
        const ok = await upsertReview(
          tourist._id,
          'destination',
          likedDests[i]._id,
          ratingFor(t + i),
          REVIEW_COMMENTS[(t + i) % REVIEW_COMMENTS.length]
        );
        if (ok) reviewAdds += 1;
      }

      // A couple entity reviews for hotel/guide/activity models
      if (likedHotels[0]) {
        const ok = await upsertReview(
          tourist._id,
          'hotel',
          likedHotels[0]._id,
          ratingFor(t + 1),
          REVIEW_COMMENTS[(t + 1) % REVIEW_COMMENTS.length]
        );
        if (ok) reviewAdds += 1;
      }
      if (likedGuides[0]) {
        const ok = await upsertReview(
          tourist._id,
          'guide',
          likedGuides[0]._id,
          ratingFor(t + 2),
          REVIEW_COMMENTS[(t + 2) % REVIEW_COMMENTS.length]
        );
        if (ok) reviewAdds += 1;
      }
      if (likedActs[0]) {
        const ok = await upsertReview(
          tourist._id,
          'activity',
          likedActs[0]._id,
          ratingFor(t + 3),
          REVIEW_COMMENTS[(t + 3) % REVIEW_COMMENTS.length]
        );
        if (ok) reviewAdds += 1;
      }
    }

    const destPositives = await Wishlist.aggregate([
      { $unwind: '$items' },
      { $match: { 'items.itemType': 'destination' } },
      { $count: 'n' },
    ]);
    const destReviews = await Review.countDocuments({ targetType: 'destination' });

    console.log('ML bootstrap complete.');
    console.log(`Tourists used: ${tourists.length}`);
    console.log(`Wishlist items added: ${wishlistAdds}`);
    console.log(`Reviews added: ${reviewAdds}`);
    console.log(`Destination wishlist items now: ${destPositives[0]?.n || 0}`);
    console.log(`Destination reviews now: ${destReviews}`);
    console.log('Next: npm run ml:pipeline');
  } catch (error) {
    console.error('seedMlBootstrapLabels failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close().catch(() => {});
  }
}

run();
