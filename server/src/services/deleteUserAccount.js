import User from '../models/User.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Package from '../models/Package.js';
import Booking from '../models/Booking.js';
import PaymentAttempt from '../models/PaymentAttempt.js';
import HotelOffer from '../models/HotelOffer.js';
import Review from '../models/Review.js';
import Wishlist from '../models/Wishlist.js';
import Trip from '../models/Trip.js';
import Notification from '../models/Notification.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import SupportTicket from '../models/SupportTicket.js';
import Report from '../models/Report.js';
import Contact from '../models/Contact.js';
import Announcement from '../models/Announcement.js';
import CancellationPolicy from '../models/CancellationPolicy.js';
import { syncCatalogRatings } from './reviewStats.js';

function idsOf(docs) {
  return docs.map((doc) => doc._id);
}

/**
 * Permanently removes a user and the records that belong to that account.
 * Seeded catalog listings without an owner are left untouched.
 */
export async function deleteUserAccount(userId) {
  const user = await User.findById(userId);
  if (!user) {
    const error = new Error('User not found');
    error.status = 404;
    throw error;
  }

  const [hotels, guides, activities, packages] = await Promise.all([
    Hotel.find({ owner: user._id }).select('_id').lean(),
    Guide.find({ owner: user._id }).select('_id').lean(),
    Activity.find({ owner: user._id }).select('_id').lean(),
    Package.find({ owner: user._id }).select('_id').lean(),
  ]);

  const hotelIds = idsOf(hotels);
  const guideIds = idsOf(guides);
  const activityIds = idsOf(activities);
  const packageIds = idsOf(packages);

  const bookingFilter = {
    $or: [
      { tourist: user._id },
      { provider: user._id },
      ...(hotelIds.length ? [{ hotel: { $in: hotelIds } }] : []),
      ...(guideIds.length ? [{ guide: { $in: guideIds } }] : []),
      ...(activityIds.length ? [{ activity: { $in: activityIds } }] : []),
      ...(packageIds.length ? [{ package: { $in: packageIds } }] : []),
    ],
  };
  const bookings = await Booking.find(bookingFilter).select('_id').lean();
  const bookingIds = idsOf(bookings);

  const offerFilter = {
    $or: [
      { owner: user._id },
      ...(hotelIds.length ? [{ hotel: { $in: hotelIds } }] : []),
    ],
  };
  const offers = await HotelOffer.find(offerFilter).select('_id').lean();
  const offerIds = idsOf(offers);

  const conversationFilter = {
    $or: [
      { tourist: user._id },
      { provider: user._id },
      ...(hotelIds.length ? [{ hotel: { $in: hotelIds } }] : []),
      ...(guideIds.length ? [{ guide: { $in: guideIds } }] : []),
      ...(activityIds.length ? [{ activity: { $in: activityIds } }] : []),
      ...(packageIds.length ? [{ package: { $in: packageIds } }] : []),
    ],
  };
  const conversations = await Conversation.find(conversationFilter)
    .select('_id')
    .lean();
  const conversationIds = idsOf(conversations);

  const listingReports = [
    ...(hotelIds.length
      ? [{ targetType: 'hotel', targetId: { $in: hotelIds } }]
      : []),
    ...(guideIds.length
      ? [{ targetType: 'guide', targetId: { $in: guideIds } }]
      : []),
    ...(activityIds.length
      ? [{ targetType: 'activity', targetId: { $in: activityIds } }]
      : []),
  ];

  await Promise.all([
    PaymentAttempt.deleteMany({
      $or: [
        { tourist: user._id },
        { payer: user._id },
        ...(bookingIds.length ? [{ booking: { $in: bookingIds } }] : []),
        ...(hotelIds.length ? [{ hotel: { $in: hotelIds } }] : []),
        ...(offerIds.length ? [{ offer: { $in: offerIds } }] : []),
      ],
    }),
    Booking.deleteMany(bookingFilter),
    HotelOffer.deleteMany(offerFilter),
    Review.deleteMany({
      $or: [
        { tourist: user._id },
        ...(bookingIds.length ? [{ booking: { $in: bookingIds } }] : []),
        ...(hotelIds.length
          ? [{ targetType: 'hotel', targetId: { $in: hotelIds } }]
          : []),
        ...(guideIds.length
          ? [{ targetType: 'guide', targetId: { $in: guideIds } }]
          : []),
        ...(activityIds.length
          ? [{ targetType: 'activity', targetId: { $in: activityIds } }]
          : []),
      ],
    }),
    Wishlist.deleteMany({ tourist: user._id }),
    Trip.deleteMany({ tourist: user._id }),
    Notification.deleteMany({ user: user._id }),
    conversationIds.length
      ? Message.deleteMany({
          $or: [
            { conversation: { $in: conversationIds } },
            { sender: user._id },
          ],
        })
      : Message.deleteMany({ sender: user._id }),
    Conversation.deleteMany(conversationFilter),
    SupportTicket.deleteMany({ user: user._id }),
    Report.deleteMany({
      $or: [{ reporter: user._id }, ...listingReports],
    }),
    CancellationPolicy.deleteMany({ owner: user._id }),
    Hotel.deleteMany({ owner: user._id }),
    Guide.deleteMany({ owner: user._id }),
    Activity.deleteMany({ owner: user._id }),
    Package.deleteMany({ owner: user._id }),
  ]);

  const wishlistPulls = [
    hotelIds.length
      ? { itemType: 'hotel', itemId: { $in: hotelIds } }
      : null,
    guideIds.length
      ? { itemType: 'guide', itemId: { $in: guideIds } }
      : null,
    activityIds.length
      ? { itemType: 'activity', itemId: { $in: activityIds } }
      : null,
    packageIds.length
      ? { itemType: 'package', itemId: { $in: packageIds } }
      : null,
  ].filter(Boolean);

  await Promise.all(
    wishlistPulls.map((item) =>
      Wishlist.updateMany({}, { $pull: { items: item } })
    )
  );

  await Promise.all([
    SupportTicket.updateMany(
      { 'replies.author': user._id },
      { $set: { 'replies.$[reply].author': null } },
      { arrayFilters: [{ 'reply.author': user._id }] }
    ),
    HotelOffer.updateMany(
      { 'history.actor': user._id },
      { $set: { 'history.$[entry].actor': null } },
      { arrayFilters: [{ 'entry.actor': user._id }] }
    ),
    Report.updateMany({ reviewedBy: user._id }, { $set: { reviewedBy: null } }),
    Contact.updateMany({ repliedBy: user._id }, { $set: { repliedBy: null } }),
    Announcement.updateMany(
      { createdBy: user._id },
      { $set: { createdBy: null } }
    ),
    HotelOffer.updateMany(
      { reviewedBy: user._id },
      { $set: { reviewedBy: null } }
    ),
  ]);

  await User.deleteOne({ _id: user._id });
  await syncCatalogRatings();

  return {
    id: String(user._id),
    email: user.email,
    role: user.role,
  };
}
