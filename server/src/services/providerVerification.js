import User from '../models/User.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Package from '../models/Package.js';

export function listingStatusForVerification(status) {
  if (status === 'verified') return 'approved';
  if (status === 'suspended') return 'suspended';
  if (status === 'rejected') return 'rejected';
  return 'pending';
}

export async function syncProviderListings(user, status = user.verificationStatus) {
  const verified = status === 'verified';
  const listingStatus = listingStatusForVerification(status);
  if (user.role === 'hotel') {
    await Hotel.updateMany(
      { owner: user._id },
      { verified, listingStatus }
    );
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
 * public. Seeded catalog entries have no owner and are intentionally untouched.
 */
export async function syncAllOwnedListingVerification() {
  const providers = await User.find({
    role: { $in: ['hotel', 'guide', 'activity'] },
  })
    .select('_id role verificationStatus')
    .lean();
  for (const provider of providers) {
    await syncProviderListings(provider, provider.verificationStatus);
  }
  return providers.length;
}
