import mongoose from 'mongoose';
import HomeContent from '../models/HomeContent.js';

export const HOME_CONTENT_LIMITS = {
  destination: 9,
  hotel: 4,
  guide: 4,
  activity: 4,
  package: 4,
};

export function combineHomeQuery(baseQuery, extra = {}) {
  const parts = [];
  if (baseQuery && Object.keys(baseQuery).length) parts.push(baseQuery);
  if (extra && Object.keys(extra).length) parts.push(extra);
  if (!parts.length) return {};
  return parts.length === 1 ? parts[0] : { $and: parts };
}

export async function getSavedHomeIds(type) {
  const doc = await HomeContent.findOne({ type }).select('itemIds').lean();
  if (!doc) return null;
  return (doc.itemIds || []).map((id) => String(id));
}

export async function getHomeContentDocs({
  type,
  Model,
  baseQuery = {},
  flag,
  sort = { rating: -1, reviewCount: -1, name: 1 },
  populate = null,
  limit = HOME_CONTENT_LIMITS[type] || 4,
}) {
  const savedIds = await getSavedHomeIds(type);

  if (savedIds !== null) {
    const validIds = savedIds
      .filter((id) => mongoose.Types.ObjectId.isValid(id))
      .slice(0, limit);
    if (!validIds.length) return [];

    let query = Model.find(combineHomeQuery(baseQuery, { _id: { $in: validIds } }));
    if (populate) query = query.populate(populate);
    const docs = await query.lean();

    const byId = new Map(docs.map((doc) => [String(doc._id), doc]));
    return validIds.map((id) => byId.get(id)).filter(Boolean);
  }

  let query = Model.find(combineHomeQuery(baseQuery, { [flag]: true }))
    .sort(sort)
    .limit(limit);
  if (populate) query = query.populate(populate);
  return query.lean();
}
