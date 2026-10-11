import 'dotenv/config';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import User from '../models/User.js';
import { getKhaltiConfig, lookupKhaltiPayment } from '../services/khalti.js';
import { initiateKhaltiPaymentForBooking } from '../services/paymentService.js';

const bookingId = process.argv[2];
if (!bookingId) {
  console.error('Usage: node src/scripts/dryRunKhalti.js <bookingId>');
  process.exit(1);
}

await mongoose.connect(process.env.MONGO_URI);
console.log('Khalti config:', {
  ...getKhaltiConfig(),
  secretKey: getKhaltiConfig().secretKey ? '(set)' : '(missing)',
});

const booking = await Booking.findById(bookingId);
if (!booking) {
  console.error('Booking not found');
  await mongoose.disconnect();
  process.exit(1);
}
const tourist = await User.findById(booking.tourist);

const { attempt, paymentUrl, pidx } = await initiateKhaltiPaymentForBooking(
  booking,
  tourist || booking.tourist
);
console.log('\nbooking total :', booking.totalAmount);
console.log('charged amount:', attempt.amount);
console.log('pidx          :', pidx);
console.log('payment url   :', paymentUrl);
console.log('expires at    :', attempt.expiresAt);

const remote = await lookupKhaltiPayment(pidx);
console.log('\nlookup        :', remote);

await mongoose.disconnect();
