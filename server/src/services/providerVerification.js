import User from '../models/User.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Package from '../models/Package.js';
import { hasSubmittedKyc, isKycComplete } from '../utils/kyc.js';
import { isCatalogListing } from '../utils/listingFilter.js';
import { CATALOG_HOTEL_SLUGS } from '../seed/seedHotels.js';
import { CATALOG_GUIDE_SLUGS } from '../seed/seedGuides.js';
import { CATALOG_ACTIVITY_SLUGS } from '../seed/seedActivities.js';
import { CATALOG_PACKAGE_SLUGS } from '../seed/seedPackages.js';

const PENDING_OR_MISSING = {
  $or: [
    { listingStatus: 'pending' },
    { listingStatus: { $exists: false } },
    { listingStatus: null },
  ],
};

export async function resetUnsubmittedProviderVerification() {
  const pending = await User.find({
    role: { $in: ['hotel', 'guide', 'activity'] },
    verificationStatus: 'pending',
  }).select('_id role kycSubmittedAt kycCitizenshipPhoto kycBusinessPhoto');

  const ids = pending.filter((user) => !hasSubmittedKyc(user)).map((user) => user._id);
  if (!ids.length) return 0;

  const result = await User.updateMany(
    { _id: { $in: ids } },
    { $set: { verificationStatus: 'none' } }
  );
  return result.modifiedCount || 0;
}

function accountBlocked(status) {
  return status === 'suspended' || status === 'rejected';
}

function listingApproved(listing, catalog) {
  const status = listing.listingStatus || (catalog ? 'approved' : 'pending');
  return status === 'approved';
}

function publicVerified({ catalog, blocked, kycReady, approved }) {
  if (blocked) return false;
  if (catalog) return approved;
  return Boolean(kycReady && approved);
}

async function syncHotelListings(user, status) {
  const hotels = await Hotel.find({ owner: user._id }).sort({ createdAt: 1 });
  const kycReady = status === 'verified' && isKycComplete(user);
  const blocked = accountBlocked(status);

  for (const hotel of hotels) {
    const catalog = isCatalogListing('hotel', hotel.slug);
    if (!hotel.listingStatus) {
      hotel.listingStatus = catalog ? 'approved' : 'pending';
    }
    hotel.verified = publicVerified({
      catalog,
      blocked,
      kycReady,
      approved: listingApproved(hotel, catalog),
    });
    await hotel.save();
  }
}

async function syncOwnedDocs(Model, type, ownerId, status, user) {
  const docs = await Model.find({ owner: ownerId });
  const kycReady = status === 'verified' && isKycComplete(user);
  const blocked = accountBlocked(status);

  for (const doc of docs) {
    const catalog = isCatalogListing(type, doc.slug);
    if (!doc.listingStatus) {
      doc.listingStatus = catalog ? 'approved' : 'pending';
    }
    if (type !== 'package') {
      doc.verified = publicVerified({
        catalog,
        blocked,
        kycReady,
        approved: listingApproved(doc, catalog),
      });
    }
    await doc.save();
  }
}

export async function syncProviderListings(user, status = user.verificationStatus) {
  if (!user?._id) return;
  if (user.role === 'hotel') {
    await syncHotelListings(user, status);
  } else if (user.role === 'guide') {
    await syncOwnedDocs(Guide, 'guide', user._id, status, user);
  } else if (user.role === 'activity') {
    await Promise.all([
      syncOwnedDocs(Activity, 'activity', user._id, status, user),
      syncOwnedDocs(Package, 'package', user._id, status, user),
    ]);
  }
}

/**
 * Catalog seed listings were force-reset to pending by KYC sync.
 * Admin moderation uses rejected/suspended, so pending catalog rows can be restored.
 */
export async function repairCatalogListingStatus() {
  const catalogGuides = [...CATALOG_GUIDE_SLUGS, 'demo-tour-guide'];
  await Promise.all([
    Hotel.updateMany(
      { slug: { $in: CATALOG_HOTEL_SLUGS }, ...PENDING_OR_MISSING },
      { $set: { listingStatus: 'approved', verified: true } }
    ),
    Guide.updateMany(
      { slug: { $in: catalogGuides }, ...PENDING_OR_MISSING },
      { $set: { listingStatus: 'approved', verified: true } }
    ),
    Activity.updateMany(
      { slug: { $in: CATALOG_ACTIVITY_SLUGS }, ...PENDING_OR_MISSING },
      { $set: { listingStatus: 'approved', verified: true } }
    ),
    Package.updateMany(
      { slug: { $in: CATALOG_PACKAGE_SLUGS }, ...PENDING_OR_MISSING },
      { $set: { listingStatus: 'approved' } }
    ),
  ]);
}

/**
 * Keep public visibility in sync with owner KYC without rewriting
 * admin listing moderation (approved / rejected / hidden).
 */
export async function syncAllOwnedListingVerification() {
  await repairCatalogListingStatus();
  const providers = await User.find({
    role: { $in: ['hotel', 'guide', 'activity'] },
  })
    .select('_id role verificationStatus kycCitizenshipPhoto kycBusinessPhoto kycBusinessDocType')
    .lean();
  for (const provider of providers) {
    await syncProviderListings(provider, provider.verificationStatus);
  }
  return providers.length;
}
