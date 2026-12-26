import User from '../models/User.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Package from '../models/Package.js';
import { isKycComplete } from '../utils/kyc.js';
import { isAutoHotelSlug } from '../utils/hotelSlug.js';

export function listingStatusForVerification(status) {
  if (status === 'verified') return 'approved';
  if (status === 'suspended') return 'suspended';
  if (status === 'rejected') return 'rejected';
  return 'pending';
}

async function syncHotelListings(user, status) {
  const hotels = await Hotel.find({ owner: user._id }).sort({ createdAt: 1 });
  const kycReady = status === 'verified' && isKycComplete(user);
  const blockedAccount = ['suspended', 'rejected'].includes(status);

  for (let index = 0; index < hotels.length; index += 1) {
    const hotel = hotels[index];
    const catalogShared = !isAutoHotelSlug(hotel.slug) && index > 0;
    const visible = blockedAccount
      ? false
      : catalogShared
        ? true
        : kycReady;
    hotel.verified = visible;
    hotel.listingStatus = visible
      ? 'approved'
      : listingStatusForVerification(
          status === 'verified' ? 'pending' : status
        );
    await hotel.save();
  }
}

export async function syncProviderListings(user, status = user.verificationStatus) {
  const verified = status === 'verified' && isKycComplete(user);
  const listingStatus = verified
    ? 'approved'
    : listingStatusForVerification(status === 'verified' ? 'pending' : status);
  if (user.role === 'hotel') {
    await syncHotelListings(user, status);
  } else if (user.role === 'guide') {
    await Guide.updateMany(
      { owner: user._id },
      { verified, listingStatus }
    );
  } else if (user.role === 'activity') {
    await Promise.all([
      Activity.updateMany(
        { owner: user._id },
        { verified, listingStatus }
      ),
      Package.updateMany({ owner: user._id }, { listingStatus }),
    ]);
  }
}

/**
 * Repairs legacy owned listings that were created when model defaults were
 * public. Shared catalog seed hotels stay public; a provider's own hotel
 * stays hidden until KYC is complete and the account is verified.
 */
export async function syncAllOwnedListingVerification() {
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
