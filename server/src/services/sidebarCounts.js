import Booking from '../models/Booking.js';
import Conversation from '../models/Conversation.js';
import Notification from '../models/Notification.js';
import HotelOffer from '../models/HotelOffer.js';
import { countAdminQueues } from './adminQueues.js';

const BOOKING_TYPES = ['booking', 'refund', 'reschedule'];

async function unreadCount(userId, types) {
  return Notification.countDocuments({
    user: userId,
    isRead: false,
    type: { $in: types },
  });
}

function countUnseenPayments(user) {
  const filter = {
    tourist: user._id,
    status: { $in: ['confirmed', 'accepted'] },
    paymentStatus: { $nin: ['paid', 'refunded'] },
  };
  const seenAt = user.sidebarSeen?.payments;
  if (seenAt) {
    filter.$or = [
      { confirmedAt: { $gt: seenAt } },
      { confirmedAt: null, updatedAt: { $gt: seenAt } },
    ];
  }
  return Booking.countDocuments(filter);
}

async function chatUnread(user) {
  const field = user.role === 'tourist' ? 'touristUnread' : 'providerUnread';
  const match =
    user.role === 'tourist'
      ? { tourist: user._id }
      : { provider: user._id };
  const rows = await Conversation.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: `$${field}` } } },
  ]);
  return Number(rows[0]?.total) || 0;
}

export async function countSidebar(user) {
  if (!user) return {};

  if (user.role === 'admin') {
    return countAdminQueues(user);
  }

  const [bookingsPending, chat, support, announcements, kyc, payments, offers] =
    await Promise.all([
      user.role === 'tourist'
        ? unreadCount(user._id, BOOKING_TYPES)
        : Booking.countDocuments({
            provider: user._id,
            $or: [{ status: 'pending' }, { 'reschedule.status': 'pending' }],
          }),
      ['tourist', 'hotel', 'guide', 'activity'].includes(user.role)
        ? chatUnread(user)
        : 0,
      unreadCount(user._id, ['support']),
      unreadCount(user._id, ['announcement']),
      ['hotel', 'guide', 'activity'].includes(user.role)
        ? unreadCount(user._id, ['verification'])
        : 0,
      user.role === 'tourist' ? countUnseenPayments(user) : 0,
      user.role === 'hotel'
        ? HotelOffer.countDocuments({
            owner: user._id,
            status: 'awaiting_hotel_acceptance',
          })
        : 0,
    ]);

  return {
    bookings: bookingsPending,
    chat,
    support,
    announcements,
    kyc,
    payments,
    offers,
  };
}

export const SIDEBAR_SEEN_TYPES = {
  bookings: BOOKING_TYPES,
  support: ['support'],
  announcements: ['announcement'],
  kyc: ['verification'],
  offers: ['offer'],
};
