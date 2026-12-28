import path from 'path';
import { fileURLToPath } from 'url';
import './config/env.js';
import http from 'http';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import Conversation from './models/Conversation.js';
import SupportTicket from './models/SupportTicket.js';
import { migrateLegacyInvoiceNumbers } from './utils/invoice.js';
import { seedDestinations } from './seed/seedDestinations.js';
import { seedHotels } from './seed/seedHotels.js';
import { seedActivities } from './seed/seedActivities.js';
import { seedPackages } from './seed/seedPackages.js';
import { seedGuides } from './seed/seedGuides.js';
import { seedUsers } from './seed/seedUsers.js';
import contactRoutes from './routes/contactRoutes.js';
import destinationRoutes from './routes/destinationRoutes.js';
import hotelRoutes from './routes/hotelRoutes.js';
import activityRoutes from './routes/activityRoutes.js';
import packageRoutes from './routes/packageRoutes.js';
import guideRoutes from './routes/guideRoutes.js';
import authRoutes from './routes/authRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import supportRoutes from './routes/supportRoutes.js';
import ticketPortalRoutes from './routes/ticketPortalRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import tripRoutes from './routes/tripRoutes.js';
import hotelManageRoutes from './routes/hotelManageRoutes.js';
import guideManageRoutes from './routes/guideManageRoutes.js';
import activityManageRoutes from './routes/activityManageRoutes.js';
import packageManageRoutes from './routes/packageManageRoutes.js';
import hotelAliasRoutes from './routes/hotelAliasRoutes.js';
import guideAliasRoutes from './routes/guideAliasRoutes.js';
import providerAliasRoutes from './routes/providerAliasRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import chatRoutes from './routes/chatRoutes.js';
import aiRoutes from './routes/aiRoutes.js';
import mlRoutes from './routes/mlRoutes.js';
import weatherRoutes from './routes/weatherRoutes.js';
import festivalRoutes from './routes/festivalRoutes.js';
import calendarRoutes from './routes/calendarRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import wishlistRoutes from './routes/wishlistRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import policyRoutes from './routes/policyRoutes.js';
import newsletterRoutes from './routes/newsletterRoutes.js';
import announcementRoutes from './routes/announcementRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import hotelOfferRoutes from './routes/hotelOfferRoutes.js';
import adminHotelOfferRoutes from './routes/adminHotelOfferRoutes.js';
import adminListingRoutes from './routes/adminListingRoutes.js';
import { verifyMailer } from './utils/mailer.js';
import { attachSocket } from './socket.js';
import { startReminderJob } from './jobs/reminders.js';
import { startChatDigestJob } from './jobs/chatDigests.js';
import { startOfferExpiryJob } from './jobs/offerExpiry.js';
import { startBookingPaymentExpiryJob } from './jobs/bookingPaymentExpiry.js';
import {
  resetUnsubmittedProviderVerification,
  syncAllOwnedListingVerification,
} from './services/providerVerification.js';
import {
  purgeSyntheticReviews,
  syncCatalogRatings,
} from './services/reviewStats.js';
import { checkGeminiConnection } from './services/ai/geminiClient.js';
import { checkMlServiceHealth } from './services/planning/mlServiceClient.js';
import { isMlModelLoaded } from './services/planning/mlDestinationModel.js';
import { isModelLoaded } from './services/planning/mlModel.js';

function localMlReady() {
  return (
    isMlModelLoaded() &&
    isModelLoaded('hotel_classifier') &&
    isModelLoaded('guide_classifier') &&
    isModelLoaded('activity_classifier')
  );
}

async function logAiAndMlStatus() {
  const [gemini, mlService] = await Promise.all([
    checkGeminiConnection(),
    checkMlServiceHealth(),
  ]);

  console.log(gemini.ok ? 'Gemini → Connected' : 'Gemini → Not connected');
  console.log(
    mlService.ok || localMlReady() ? 'ML → Connected' : 'ML → Not connected'
  );
}

const app = express();
const PORT = process.env.PORT || 5000;
const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/GhumDhim';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, 'public');
const uploadsDir = path.join(__dirname, '..', 'uploads');

const configuredClients = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.split(',').map((s) => s.trim().replace(/\/+$/, ''))
  : [];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);

      // Allow configured origin, Vercel domains, and local dev
      if (
        !process.env.CLIENT_URL ||
        process.env.CLIENT_URL === '*' ||
        configuredClients.includes(origin) ||
        origin.endsWith('.vercel.app') ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
      ) {
        return callback(null, true);
      }

      return callback(null, true);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(publicDir));
app.use('/uploads', express.static(uploadsDir));

app.get('/', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.get('/api/health', (_req, res) => {
  const dbState = mongoose.connection.readyState;
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  res.json({
    status: 'ok',
    message: 'GhumDhim API is running',
    brand: 'Plan. Explore. Experience Nepal.',
    database: {
      name: mongoose.connection.name || 'GhumDhim',
      status: states[dbState] || 'unknown',
    },
    email: {
      configured: Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASS),
      user: process.env.EMAIL_USER || null,
    },
  });
});

app.use('/api/destinations', destinationRoutes);
app.use('/api/hotels', hotelRoutes);
app.use('/api/activities', activityRoutes);
app.use('/api/packages', packageRoutes);
app.use('/api/guides', guideRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/tickets', ticketPortalRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/hotel/offers', hotelOfferRoutes);
app.use('/api/admin/hotel-offers', adminHotelOfferRoutes);
app.use('/api/admin/listings', adminListingRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/hotel-manage', hotelManageRoutes);
app.use('/api/guide-manage', guideManageRoutes);
app.use('/api/activity-manage', activityManageRoutes);
app.use('/api/provider/packages', packageManageRoutes);
app.use('/api/hotel', hotelAliasRoutes);
app.use('/api/guide', guideAliasRoutes);
app.use('/api/provider', providerAliasRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/ml', mlRoutes);
app.use('/api/weather', weatherRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/festivals', festivalRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/policies', policyRoutes);
app.use('/api/newsletter', newsletterRoutes);
app.use('/api/announcements', announcementRoutes);

let server;

function listenWithRetry(port, attempts = 12, delayMs = 500) {
  return new Promise((resolve, reject) => {
    const tryListen = (left) => {
      const httpServer = http.createServer(app);
      attachSocket(httpServer, app);

      const candidate = httpServer.listen(port, () => {
        console.log(`GhumDhim server listening on http://localhost:${port}`);
        resolve(httpServer);
      });

      candidate.on('error', (err) => {
        candidate.close(() => {});
        if (err.code === 'EADDRINUSE' && left > 0) {
          console.warn(
            `Port ${port} in use — retrying in ${delayMs}ms (${left} left)...`
          );
          setTimeout(() => tryListen(left - 1), delayMs);
          return;
        }
        reject(err);
      });
    };

    tryListen(attempts);
  });
}

async function seedData() {
  const seededCount = await seedDestinations();
  console.log(`Popular destinations ready: ${seededCount}`);

  const hotelCount = await seedHotels();
  console.log(`Hotels ready: ${hotelCount}`);

  const activityCount = await seedActivities();
  console.log(`Activities ready: ${activityCount}`);

  const packageCount = await seedPackages();
  console.log(`Packages ready: ${packageCount}`);

  const guideCount = await seedGuides();
  console.log(`Guides ready: ${guideCount}`);

  const users = await seedUsers();
  console.log('Demo users ready:', users);

  try {
    await verifyMailer();
    console.log(`Email ready → ${process.env.EMAIL_USER}`);
  } catch (mailError) {
    console.warn('Email not verified:', mailError.message);
  }
}

async function start() {
  try {
    await mongoose.connect(MONGO_URI, {
      dbName: 'GhumDhim',
      serverSelectionTimeoutMS: 10000,
    });

    console.log(`MongoDB connected → database: ${mongoose.connection.name}`);
    await logAiAndMlStatus();
    // Remove the former hotel/guide-only unique index after chat gained
    // activity and package targets, then create the current schema indexes.
    await Conversation.syncIndexes();
    const migratedTickets = await SupportTicket.migrateLegacyTicketNumbers();
    if (migratedTickets) {
      console.log(`Support ticket IDs updated: ${migratedTickets}`);
    }
    const migratedInvoices = await migrateLegacyInvoiceNumbers();
    if (migratedInvoices) {
      console.log(`Invoice IDs updated: ${migratedInvoices}`);
    }

    server = await listenWithRetry(PORT);
    startBookingPaymentExpiryJob();
    await seedData();
    const purgedReviews = await purgeSyntheticReviews();
    if (purgedReviews) {
      console.log(`Removed synthetic ML reviews: ${purgedReviews}`);
    }
    await syncCatalogRatings();
    console.log('Catalog ratings synced from real reviews');
    const resetUnsubmitted = await resetUnsubmittedProviderVerification();
    if (resetUnsubmitted) {
      console.log(
        `Provider verification reset until KYC submit: ${resetUnsubmitted}`
      );
    }
    const syncedProviders = await syncAllOwnedListingVerification();
    console.log(`Provider listing verification synced: ${syncedProviders}`);
    startReminderJob();
    startChatDigestJob();
    startOfferExpiryJob();
  } catch (error) {
    console.error('Failed to start server:', error.message);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`\n${signal} received — shutting down...`);
  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.connection.close();
  } catch (error) {
    console.error('Shutdown error:', error.message);
  } finally {
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('TERM'));

start();
