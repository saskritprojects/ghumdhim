import mongoose from 'mongoose';
import Review from '../models/Review.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Destination from '../models/Destination.js';
import Package from '../models/Package.js';

const EMPTY = Object.freeze({ rating: 0, reviewCount: 0 });

/** Comments written by the ML bootstrap seeder — not real guest reviews. */
export const SYNTHETIC_REVIEW_COMMENTS = [
  'Loved this place — scenery and vibe matched what I wanted.',
  'Solid choice for my trip style and budget.',
  'Would recommend to friends planning Nepal travel.',
  'Nice experience overall; a few spots felt crowded.',
  'Not quite my style, but still worth seeing once.',
];

const SYNTHETIC_COMMENT_PATTERNS = [
  /Great destination match for/i,
  /Good hotel for .+ travel/i,
  /Guide specialization fits/i,
  /Activity matches/i,
  /Great match for .+ travel/i,
  /Not the best fit for my (interests|preferences)/i,
];

export function isSyntheticReview(review) {
  const comment = String(review?.comment || '').trim();
  if (!comment) return false;
  if (SYNTHETIC_REVIEW_COMMENTS.includes(comment)) return true;
  return SYNTHETIC_COMMENT_PATTERNS.some((re) => re.test(comment));
}

export function publicReviewMatch(extra = {}) {
  return {
    ...extra,
    comment: {
      $nin: SYNTHETIC_REVIEW_COMMENTS,
      $not: {
        $regex:
          'Great destination match for|Good hotel for .+ travel|Guide specialization fits|Activity matches|Great match for .+ travel|Not the best fit for my (interests|preferences)',
        $options: 'i',
      },
    },
  };
}

function idKey(id) {
  return id?.toString?.() || String(id || '');
}

function toObjectIds(ids = []) {
  const out = [];
  const seen = new Set();
  for (const id of ids) {
    const key = idKey(id);
    if (!key || seen.has(key)) continue;
    if (!mongoose.Types.ObjectId.isValid(key)) continue;
    seen.add(key);
    out.push(new mongoose.Types.ObjectId(key));
  }
  return out;
}

function toPlain(item) {
  if (!item) return item;
  if (typeof item.toObject === 'function') return item.toObject();
  return { ...item };
}

export function emptyReviewStats() {
  return { rating: 0, reviewCount: 0 };
}

export async function reviewStatsMap(targetType, ids = []) {
  const objectIds = toObjectIds(ids);
  const map = new Map();
  if (!targetType || !objectIds.length) return map;

  const rows = await Review.aggregate([
    {
      $match: publicReviewMatch({
        targetType,
        targetId: { $in: objectIds },
      }),
    },
    {
      $group: {
        _id: '$targetId',
        avg: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);

  for (const row of rows) {
    const count = Number(row.count) || 0;
    map.set(idKey(row._id), {
      rating: count ? Math.round(Number(row.avg) * 10) / 10 : 0,
      reviewCount: count,
    });
  }
  return map;
}

export function applyStatsToItem(item, statsMap) {
  if (!item) return item;
  const plain = toPlain(item);
  const stats = statsMap.get(idKey(plain._id)) || EMPTY;
  return {
    ...plain,
    rating: stats.rating,
    reviewCount: stats.reviewCount,
  };
}

export async function applyLiveReviewStats(items, targetType) {
  const list = Array.isArray(items) ? items : items ? [items] : [];
  if (!list.length) return Array.isArray(items) ? [] : items || null;

  const statsMap = await reviewStatsMap(
    targetType,
    list.map((item) => item?._id)
  );
  const mapped = list.map((item) => applyStatsToItem(item, statsMap));
  return Array.isArray(items) ? mapped : mapped[0];
}

export function withoutPackageReviews(pkg) {
  if (!pkg) return pkg;
  const plain = toPlain(pkg);
  return { ...plain, rating: 0, reviewCount: 0 };
}

async function syncModelRatings(Model, targetType) {
  const docs = await Model.find({}).select('_id').lean();
  if (!docs.length) return 0;
  const statsMap = await reviewStatsMap(
    targetType,
    docs.map((d) => d._id)
  );
  await Model.bulkWrite(
    docs.map((doc) => {
      const stats = statsMap.get(idKey(doc._id)) || EMPTY;
      return {
        updateOne: {
          filter: { _id: doc._id },
          update: { $set: { rating: stats.rating, reviewCount: stats.reviewCount } },
        },
      };
    })
  );
  return docs.length;
}

export async function purgeSyntheticReviews() {
  const result = await Review.deleteMany({
    $or: [
      { comment: { $in: SYNTHETIC_REVIEW_COMMENTS } },
      ...SYNTHETIC_COMMENT_PATTERNS.map((re) => ({ comment: { $regex: re } })),
    ],
  });
  return result.deletedCount || 0;
}

/** Persist live review aggregates so sorts/filters match what listings show. */
export async function syncCatalogRatings() {
  await Promise.all([
    syncModelRatings(Hotel, 'hotel'),
    syncModelRatings(Guide, 'guide'),
    syncModelRatings(Activity, 'activity'),
    syncModelRatings(Destination, 'destination'),
    Package.updateMany({}, { $set: { rating: 0, reviewCount: 0 } }),
  ]);
}
