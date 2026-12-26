import User from '../models/User.js';
import Hotel from '../models/Hotel.js';
import { isProviderKycReady } from './kyc.js';
import { isAutoHotelSlug } from './hotelSlug.js';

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
