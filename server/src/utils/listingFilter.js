import User from '../models/User.js';
import Hotel from '../models/Hotel.js';
import { isProviderKycReady } from './kyc.js';
import { isAutoHotelSlug } from './hotelSlug.js';
import { CATALOG_HOTEL_SLUGS } from '../seed/seedHotels.js';
import { CATALOG_GUIDE_SLUGS } from '../seed/seedGuides.js';
import { CATALOG_ACTIVITY_SLUGS } from '../seed/seedActivities.js';
import { CATALOG_PACKAGE_SLUGS } from '../seed/seedPackages.js';

const CATALOG_GUIDE_SLUG_SET = new Set([...CATALOG_GUIDE_SLUGS, 'demo-tour-guide']);
const CATALOG_ACTIVITY_SLUG_SET = new Set(CATALOG_ACTIVITY_SLUGS);
const CATALOG_PACKAGE_SLUG_SET = new Set(CATALOG_PACKAGE_SLUGS);
const CATALOG_HOTEL_SLUG_SET = new Set(CATALOG_HOTEL_SLUGS);

export function isCatalogListing(type, slug) {
  const value = String(slug || '');
  if (type === 'hotel') {
    return CATALOG_HOTEL_SLUG_SET.has(value) || !isAutoHotelSlug(value);
  }
  if (type === 'guide') return CATALOG_GUIDE_SLUG_SET.has(value);
  if (type === 'activity') return CATALOG_ACTIVITY_SLUG_SET.has(value);
  if (type === 'package') return CATALOG_PACKAGE_SLUG_SET.has(value);
  return false;
}

/**
 * Public catalog: verified + approved (pending/rejected/suspended hidden).
 */
export function publicListingFilter(extra = {}) {
  return {
    $and: [
      { verified: true },
      { listingStatus: 'approved' },
      ...(Object.keys(extra).length ? [extra] : []),
    ],
  };
}

/**
 * Hotels owned by providers who are not KYC-verified stay hidden.
 * Shared catalog seed listings remain public, except the owner's primary hotel.
 */
export async function hiddenUnverifiedHotelIds() {
  const owners = await User.find({ role: 'hotel' })
    .select(
      '_id verificationStatus kycCitizenshipPhoto kycBusinessPhoto kycBusinessDocType role'
    )
    .lean();

  const hidden = [];
  for (const owner of owners) {
    const hotels = await Hotel.find({ owner: owner._id })
      .sort({ createdAt: 1 })
      .select('_id slug')
      .lean();
    if (!hotels.length) continue;

    const blockedAccount = ['suspended', 'rejected'].includes(
      owner.verificationStatus
    );
    const kycReady = isProviderKycReady(owner);

    hotels.forEach((hotel, index) => {
      if (blockedAccount || !kycReady) {
        if (blockedAccount || isAutoHotelSlug(hotel.slug) || index === 0) {
          hidden.push(hotel._id);
        }
      }
    });
  }
  return hidden;
}

export async function publicHotelFilter(extra = {}) {
  const hiddenIds = await hiddenUnverifiedHotelIds();
  const filter = publicListingFilter(extra);
  if (hiddenIds.length) {
    filter.$and.push({ _id: { $nin: hiddenIds } });
  }
  return filter;
}

/** Public packages stay approved and hide when the owner account is blocked. */
export async function publicPackageFilter(extra = {}) {
  const blockedOwners = await User.find({
    verificationStatus: { $in: ['suspended', 'rejected'] },
  }).distinct('_id');
  const filter = {
    $and: [
      { listingStatus: 'approved' },
      {
        $or: [{ owner: null }, { owner: { $nin: blockedOwners } }],
      },
      ...(Object.keys(extra).length ? [extra] : []),
    ],
  };
  return filter;
}
