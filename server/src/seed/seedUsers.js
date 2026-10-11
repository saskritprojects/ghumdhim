import User from '../models/User.js';
import Hotel from '../models/Hotel.js';
import Guide from '../models/Guide.js';
import Activity from '../models/Activity.js';
import Destination from '../models/Destination.js';
import Festival from '../models/Festival.js';
import Package from '../models/Package.js';

const DEMO_USERS = [
  {
    email: 'admin@ghumdhim.com',
    password: 'Admin1234',
    name: 'GhumDhim Admin',
    role: 'admin',
    verificationStatus: 'verified',
  },
  {
    email: 'hotel@ghumdhim.com',
    password: 'Hotel1234',
    name: 'Demo Hotel Owner',
    role: 'hotel',
    businessName: 'Himalayan Stay Group',
    verificationStatus: 'verified',
  },
  {
    email: 'guide@ghumdhim.com',
    password: 'Guide1234',
    name: 'Demo Tour Guide',
    role: 'guide',
    businessName: 'Summit Trails Guides',
    verificationStatus: 'verified',
  },
  {
    email: 'activity@ghumdhim.com',
    password: 'Activity1234',
    name: 'Demo Activity Provider',
    role: 'activity',
    businessName: 'Nepal Adventure Co',
    verificationStatus: 'verified',
  },
  {
    email: 'tourist@ghumdhim.com',
    password: 'Tourist1234',
    name: 'Demo Tourist',
    role: 'tourist',
    verificationStatus: 'none',
    interests: ['trekking', 'culture', 'nature'],
    travelStyle: 'balanced',
  },
];

const COORDS = {
  Kathmandu: { lat: 27.7172, lng: 85.324 },
  Pokhara: { lat: 28.2096, lng: 83.9856 },
  Chitwan: { lat: 27.5291, lng: 84.3542 },
  'Everest Region': { lat: 27.9881, lng: 86.925 },
  Lumbini: { lat: 27.4833, lng: 83.2767 },
  Bandipur: { lat: 27.9333, lng: 84.4167 },
};

const AUTO_HOTEL_SLUG_RE = /^hotel-[a-f\d]{6}-/i;
const GUIDE_OWNER_PASSWORD = 'Guide1234';
const DEMO_GUIDE_SLUG = 'demo-tour-guide';

function guideOwnerEmail(guide) {
  const base = String(guide.slug || guide.name || 'guide')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return `${base || 'guide'}@guides.ghumdhim.com`;
}

/** One dedicated user per seeded guide listing so no account owns two profiles. */
async function ensureGuideOwner(guide, demoGuideUser) {
  if (guide.slug === DEMO_GUIDE_SLUG) return demoGuideUser;

  // Never touch a listing that belongs to a real signed-up guide.
  const ownedByRealUser =
    guide.owner && String(guide.owner) !== String(demoGuideUser?._id);
  if (ownedByRealUser) {
    const current = await User.findById(guide.owner);
    if (current && !current.email.endsWith('@guides.ghumdhim.com')) {
      return current;
    }
  }

  const email = guideOwnerEmail(guide);
  let owner = await User.findOne({ email });
  if (!owner) {
    owner = await User.create({
      name: guide.name,
      email,
      phone: '+9779800000000',
      password: await User.hashPassword(GUIDE_OWNER_PASSWORD),
      role: 'guide',
      businessName: guide.title || 'Licensed Tour Guide',
      verificationStatus: 'verified',
      isEmailVerified: true,
      authProviders: ['local'],
      avatar: guide.image || '',
    });
  } else {
    owner.role = 'guide';
    owner.verificationStatus = 'verified';
    owner.isEmailVerified = true;
    if (!owner.avatar && guide.image) owner.avatar = guide.image;
    await owner.save();
  }
  return owner;
}

/** The demo guide account owns one listing that mirrors its account identity. */
async function ensureDemoGuideListing(demoGuideUser) {
  if (!demoGuideUser) return;
  let guide = await Guide.findOne({ slug: DEMO_GUIDE_SLUG });
  if (!guide) {
    guide = new Guide({ slug: DEMO_GUIDE_SLUG });
  }
  guide.name = demoGuideUser.name;
  guide.title = demoGuideUser.businessName || 'Licensed Tour Guide';
  guide.owner = demoGuideUser._id;
  guide.specialization = guide.specialization || 'Cultural';
  guide.location = guide.location || 'Kathmandu, Nepal';
  guide.languages = guide.languages?.length
    ? guide.languages
    : ['English', 'Nepali'];
  guide.experienceYears = guide.experienceYears || 6;
  guide.bio =
    guide.bio ||
    'Licensed guide for cultural walks and short treks around Kathmandu Valley.';
  guide.image =
    guide.image ||
    demoGuideUser.avatar ||
    'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=800&q=80';
  guide.rating = guide.rating ?? 4.7;
  guide.dailyRate = guide.dailyRate || 5500;
  guide.verified = true;
  guide.listingStatus = 'approved';
  await guide.save();
}

export async function seedUsers() {
  const created = {};
  for (const demo of DEMO_USERS) {
    let user = await User.findOne({ email: demo.email }).select('+password');
    if (!user) {
      user = await User.create({
        name: demo.name,
        email: demo.email,
        phone: '+9779800000000',
        password: await User.hashPassword(demo.password),
        role: demo.role,
        businessName: demo.businessName || '',
        verificationStatus: demo.verificationStatus,
        isEmailVerified: true,
        authProviders: ['local'],
        interests: demo.interests || [],
        travelStyle: demo.travelStyle || '',
      });
    } else {
      user.role = demo.role;
      user.verificationStatus = demo.verificationStatus;
      user.isEmailVerified = true;
      user.businessName = demo.businessName || user.businessName;
      if (!user.password) {
        user.password = await User.hashPassword(demo.password);
      }
      await user.save();
    }
    created[demo.role] = user;
  }

  // Assign ownership of catalog listings
  const hotelOwner = created.hotel;
  const guideOwner = created.guide;
  const activityOwner = created.activity;

  const hotels = await Hotel.find({});
  for (const hotel of hotels) {
    // Listings created from a hotel dashboard belong to that account, never the demo one.
    if (AUTO_HOTEL_SLUG_RE.test(hotel.slug)) continue;
    if (hotel.owner && String(hotel.owner) !== String(hotelOwner._id)) {
      const currentOwner = await User.findById(hotel.owner).select('email');
      if (currentOwner && currentOwner.email !== hotelOwner.email) continue;
    }
    hotel.owner = hotelOwner._id;
    hotel.verified = true;
    hotel.listingStatus = 'approved';
    if (!hotel.rooms?.length) {
      hotel.rooms = [
        {
          name: 'Standard Room',
          type: 'Standard',
          pricePerNight: hotel.pricePerNight,
          capacity: 2,
          totalCount: 4,
          amenities: [],
        },
        {
          name: 'Deluxe Room',
          type: 'Deluxe',
          pricePerNight: Math.round(hotel.pricePerNight * 1.4),
          capacity: 3,
          totalCount: 2,
          amenities: [],
        },
      ];
    }
    const coords = COORDS[hotel.destination] || COORDS.Kathmandu;
    if (hotel.latitude == null) {
      hotel.latitude = coords.lat + (Math.random() - 0.5) * 0.05;
      hotel.longitude = coords.lng + (Math.random() - 0.5) * 0.05;
    }
    await hotel.save();
  }

  // A guide is a single person: each listing gets its own owner account, and the
  // demo guide account keeps exactly one listing of its own.
  await ensureDemoGuideListing(guideOwner);
  const guides = await Guide.find({});
  for (const guide of guides) {
    const owner = await ensureGuideOwner(guide, guideOwner);
    guide.owner = owner._id;
    guide.verified = true;
    guide.listingStatus = 'approved';
    if (!guide.dailyRate) guide.dailyRate = 5500;
    // Keep destinations as Destination ObjectIds only — skip string locations
    if (Array.isArray(guide.destinations)) {
      guide.destinations = guide.destinations.filter((d) => {
        try {
          return Boolean(d) && String(d).match(/^[a-f\d]{24}$/i);
        } catch {
          return false;
        }
      });
    }
    await guide.save();
  }

  const activities = await Activity.find({});
  for (const activity of activities) {
    if (activity.owner && String(activity.owner) !== String(activityOwner._id)) {
      const currentOwner = await User.findById(activity.owner).select('email');
      if (currentOwner && currentOwner.email !== activityOwner.email) continue;
    }
    activity.owner = activityOwner._id;
    activity.verified = true;
    activity.listingStatus = 'approved';
    const coords = COORDS[activity.destination] || COORDS.Pokhara;
    if (activity.latitude == null) {
      activity.latitude = coords.lat;
      activity.longitude = coords.lng;
    }
    await activity.save();
  }

  // Assign package ownership to activity provider so bookings are actionable
  const packages = await Package.find({});
  for (const pkg of packages) {
    if (pkg.owner && String(pkg.owner) !== String(activityOwner._id)) {
      const currentOwner = await User.findById(pkg.owner).select('email');
      if (currentOwner && currentOwner.email !== activityOwner.email) continue;
    }
    pkg.owner = activityOwner._id;
    pkg.listingStatus = 'approved';
    await pkg.save();
  }

  // Destination coords + budgets
  const destinations = await Destination.find({});
  for (const dest of destinations) {
    const key = Object.keys(COORDS).find((k) =>
      dest.name.toLowerCase().includes(k.toLowerCase().split(' ')[0])
    );
    const coords = key ? COORDS[key] : COORDS.Kathmandu;
    if (dest.latitude == null) {
      dest.latitude = coords.lat;
      dest.longitude = coords.lng;
    }
    if (!dest.estimatedDailyBudget) dest.estimatedDailyBudget = 5000;
    if (!dest.bestMonths?.length) {
      dest.bestMonths = [3, 4, 5, 9, 10, 11];
    }
    await dest.save();
  }

  // Sample festivals
  const ktm = await Destination.findOne({
    name: /kathmandu/i,
  });
  const count = await Festival.countDocuments();
  if (count === 0 && ktm) {
    const year = new Date().getFullYear();
    await Festival.insertMany([
      {
        name: 'Dashain',
        destination: ktm._id,
        startDate: new Date(`${year}-10-01`),
        endDate: new Date(`${year}-10-15`),
        description: 'Nepal’s largest festival celebrating victory of good over evil.',
        type: 'festival',
      },
      {
        name: 'Tihar (Deepawali)',
        destination: ktm._id,
        startDate: new Date(`${year}-10-20`),
        endDate: new Date(`${year}-10-24`),
        description: 'Festival of lights with decorations and family gatherings.',
        type: 'festival',
      },
      {
        name: 'Holi',
        destination: ktm._id,
        startDate: new Date(`${year}-03-14`),
        endDate: new Date(`${year}-03-15`),
        description: 'Festival of colours welcoming spring.',
        type: 'festival',
      },
    ]);
  }

  return {
    admin: created.admin?.email,
    hotel: created.hotel?.email,
    guide: created.guide?.email,
    activity: created.activity?.email,
    tourist: created.tourist?.email,
  };
}
