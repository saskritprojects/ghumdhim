import Hotel from '../models/Hotel.js';
import { isProviderKycReady } from './kyc.js';
import { emitToAdmins } from './adminNotify.js';

/** A hotel account maps to exactly one listing; always resolve the original. */
export function findOwnHotel(userId) {
  return Hotel.findOne({ owner: userId }).sort({ createdAt: 1 });
}

/**
 * Upsert so parallel dashboard requests cannot create two listings for one owner,
 * then re-resolve the original so every caller converges on the same listing.
 */
export async function findOrCreateOwnHotel(user) {
  const existing = await findOwnHotel(user._id);
  if (existing) return existing;

  await Hotel.findOneAndUpdate(
    { owner: user._id },
    {
      $setOnInsert: {
        slug: `hotel-${user._id.toString().slice(-6)}-${Date.now().toString(36)}`,
        name: user.businessName || `${user.name}'s Hotel`,
        destination: 'Kathmandu',
        location: 'Kathmandu, Nepal',
        description: 'Update your hotel profile to attract guests.',
        image:
          'https://images.unsplash.com/photo-1566073771259-6a8506099945?w=800',
        pricePerNight: 5000,
        stars: 3,
        rating: 0,
        reviewCount: 0,
        owner: user._id,
        verified: isProviderKycReady(user),
        listingStatus: 'pending',
        rooms: [],
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  await emitToAdmins('sidebar:update', { type: 'listings' });
  return findOwnHotel(user._id);
}
