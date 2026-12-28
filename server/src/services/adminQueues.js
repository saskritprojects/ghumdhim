import User from '../models/User.js';
import Booking from '../models/Booking.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Package from '../models/Package.js';
import Contact from '../models/Contact.js';
import SupportTicket from '../models/SupportTicket.js';
import Report from '../models/Report.js';
import HotelOffer from '../models/HotelOffer.js';
import { KYC_SUBMITTED_MATCH } from '../utils/kyc.js';

export const QUEUE_KEYS = [
  'verifications',
  'listings',
  'bookings',
  'reports',
  'support',
  'contacts',
  'hotelOffers',
];

function unseenSince(seenAt) {
  return seenAt ? { $gt: seenAt } : null;
}

function pendingListingFilter(seenAt) {
  const filter = {
    $or: [
      { listingStatus: 'pending' },
      { listingStatus: { $exists: false } },
      { listingStatus: null },
    ],
  };
  if (seenAt) filter.updatedAt = { $gt: seenAt };
  return filter;
}

/** Real-time unseen live counts for admin queues (cleared when admin opens the page). */
export async function countAdminQueues(admin) {
  const seen = admin?.adminQueueSeen || {};
  const verificationSeen = unseenSince(seen.verifications);
  const bookingSeen = unseenSince(seen.bookings);
  const reportSeen = unseenSince(seen.reports);
  const supportSeen = unseenSince(seen.support);
  const contactSeen = unseenSince(seen.contacts);
  const offerSeen = unseenSince(seen.hotelOffers);

  const verificationFilter = {
    role: { $in: ['hotel', 'guide', 'activity'] },
    verificationStatus: 'pending',
    $and: [KYC_SUBMITTED_MATCH],
  };
  if (verificationSeen) {
    verificationFilter.$and.push({
      $or: [
        { kycSubmittedAt: verificationSeen },
        { kycSubmittedAt: null, updatedAt: verificationSeen },
      ],
    });
  }

  const bookingFilter = { status: 'pending' };
  if (bookingSeen) bookingFilter.createdAt = bookingSeen;

  const supportFilter = { status: { $in: ['open', 'in_progress'] } };
  if (supportSeen) supportFilter.lastActivityAt = supportSeen;

  const reportFilter = { status: 'open' };
  if (reportSeen) reportFilter.createdAt = reportSeen;

  const contactFilter = { status: 'new' };
  if (contactSeen) contactFilter.createdAt = contactSeen;

  const offerFilter = { status: 'pending_admin_review' };
  if (offerSeen) offerFilter.createdAt = offerSeen;

  const listingFilter = pendingListingFilter(seen.listings);

  const [
    verifications,
    hotels,
    guides,
    activities,
    packages,
    bookings,
    support,
    reports,
    contacts,
    hotelOffers,
  ] = await Promise.all([
    User.countDocuments(verificationFilter),
    Hotel.countDocuments(listingFilter),
    Guide.countDocuments(listingFilter),
    Activity.countDocuments(listingFilter),
    Package.countDocuments(listingFilter),
    Booking.countDocuments(bookingFilter),
    SupportTicket.countDocuments(supportFilter),
    Report.countDocuments(reportFilter),
    Contact.countDocuments(contactFilter),
    HotelOffer.countDocuments(offerFilter),
  ]);

  return {
    verifications,
    listings: hotels + guides + activities + packages,
    bookings,
    support,
    reports,
    contacts,
    hotelOffers,
  };
}
