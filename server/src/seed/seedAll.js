import '../config/env.js';
import mongoose from 'mongoose';
import { seedDestinations } from './seedDestinations.js';
import { seedHotels } from './seedHotels.js';
import { seedActivities } from './seedActivities.js';
import { seedPackages } from './seedPackages.js';
import { seedGuides } from './seedGuides.js';
import { seedUsers } from './seedUsers.js';
import Destination from '../models/Destination.js';
import Hotel from '../models/Hotel.js';
import Activity from '../models/Activity.js';
import Package from '../models/Package.js';
import Guide from '../models/Guide.js';
import Festival from '../models/Festival.js';
import User from '../models/User.js';
import { syncCatalogRatings } from '../services/reviewStats.js';

const MONGO_URI =
  process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/GhumDhim';

const force = process.argv.includes('--force');

async function clearCollections() {
  await Promise.all([
    Destination.deleteMany({}),
    Hotel.deleteMany({}),
    Activity.deleteMany({}),
    Package.deleteMany({}),
    Guide.deleteMany({}),
    Festival.deleteMany({}),
  ]);
  console.log('Cleared catalog collections');
}

async function run() {
  try {
    await mongoose.connect(MONGO_URI, {
      dbName: 'GhumDhim',
      serverSelectionTimeoutMS: 15000,
    });

    console.log(`MongoDB connected → ${mongoose.connection.name}`);
    console.log(force ? 'Mode: force reseed' : 'Mode: upsert seed');

    if (force) {
      await clearCollections();
    }

    console.log(`✓ Destinations: ${await seedDestinations()}`);
    console.log(`✓ Hotels: ${await seedHotels()}`);
    console.log(`✓ Activities: ${await seedActivities()}`);
    console.log(`✓ Packages: ${await seedPackages()}`);
    console.log(`✓ Guides: ${await seedGuides()}`);
    console.log('✓ Users:', await seedUsers());
    console.log(`✓ Users total: ${await User.countDocuments()}`);
    await syncCatalogRatings();
    console.log('✓ Catalog ratings synced from real reviews');

    console.log('\nAll seed data is ready in MongoDB.');
    console.log('\nDemo logins (password in README):');
    console.log('  admin@ghumdhim.com / Admin1234');
    console.log('  tourist@ghumdhim.com / Tourist1234');
    console.log('  hotel@ghumdhim.com / Hotel1234');
    console.log('  guide@ghumdhim.com / Guide1234');
    console.log('  activity@ghumdhim.com / Activity1234');
  } catch (error) {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close().catch(() => {});
  }
}

run();
