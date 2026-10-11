import Booking from '../models/Booking.js';
import { sendGenericEmail } from '../utils/mailer.js';

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function endOfDay(d) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

/**
 * Find confirmed/accepted bookings starting tomorrow and email the tourist.
 * Safe to call repeatedly — skips if reminderSentAt is set.
 */
export async function runBookingReminders() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const from = startOfDay(tomorrow);
  const to = endOfDay(tomorrow);

  const bookings = await Booking.find({
    status: { $in: ['confirmed', 'accepted'] },
    reminderSentAt: null,
    $or: [
      { checkIn: { $gte: from, $lte: to } },
      { startDate: { $gte: from, $lte: to } },
      { date: { $gte: from, $lte: to } },
    ],
  })
    .populate('tourist', 'name email')
    .limit(100)
    .lean();

  let sent = 0;
  for (const booking of bookings) {
    const email = booking.tourist?.email;
    if (!email) continue;

    const when =
      booking.checkIn || booking.startDate || booking.date
        ? new Date(
            booking.checkIn || booking.startDate || booking.date
          ).toLocaleDateString()
        : 'tomorrow';

    try {
      const ok = await sendGenericEmail({
        to: email,
        name: booking.tourist?.name || 'traveller',
        subject: `Reminder: ${booking.title || 'Your booking'} is tomorrow`,
        title: 'Upcoming booking reminder',
        bodyHtml: `
          <p>Hi ${booking.tourist?.name || 'there'},</p>
          <p>This is a friendly reminder that <strong>${booking.title || 'your booking'}</strong> is scheduled for <strong>${when}</strong>.</p>
          <p>Open GhumDhim → My Bookings for details.</p>
        `,
        text: `Hi ${booking.tourist?.name || 'there'},\n\nReminder: ${booking.title || 'Your booking'} is on ${when}.\n\n— GhumDhim`,
      });

      if (ok) {
        await Booking.updateOne(
          { _id: booking._id },
          { $set: { reminderSentAt: new Date() } }
        );
        sent += 1;
      } else {
        console.log(
          `[reminders] mail skipped/failed for booking ${booking._id}`
        );
      }
    } catch (err) {
      console.warn(
        `[reminders] failed for ${booking._id}:`,
        err.message || err
      );
    }
  }

  if (bookings.length || sent) {
    console.log(
      `[reminders] checked ${bookings.length} booking(s), emailed ${sent}`
    );
  }
  return { checked: bookings.length, sent };
}

export function startReminderJob({ intervalMs = 60 * 60 * 1000 } = {}) {
  const tick = () => {
    runBookingReminders().catch((err) => {
      console.warn('[reminders] job error:', err.message || err);
    });
  };

  // Slight delay so seed/startup finishes first
  setTimeout(tick, 15_000);
  setInterval(tick, intervalMs);
  console.log(
    `[reminders] scheduled every ${Math.round(intervalMs / 60000)} min`
  );
}
