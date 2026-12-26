import mongoose from 'mongoose';

const seasonSchema = new mongoose.Schema(
  {
    name: String,
    months: String,
    temp: String,
    tone: { type: String, enum: ['best', 'good', 'cold', 'warm'], default: 'good' },
  },
  { _id: false }
);

const highlightSchema = new mongoose.Schema(
  {
    name: String,
    image: String,
  },
  { _id: false }
);

const attractionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    image: { type: String, default: '' },
    mapQuery: { type: String, default: '' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
  },
  { _id: true }
);

const destinationSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    tagline: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    about: { type: String, default: '' },
    category: {
      type: String,
      enum: [
        'popular',
        'cultural',
        'nature',
        'adventure',
        'wildlife',
        'trekking',
        'other',
      ],
      default: 'nature',
    },
    region: { type: String, required: true, trim: true },
    province: { type: String, required: true, trim: true },
    locationLabel: { type: String, default: '' },
    popularFor: [{ type: String }],
    tags: [{ type: String }],
    bestTime: { type: String, default: '' },
    elevation: { type: String, default: '' },
    recommendedDays: { type: String, default: '' },
    temperature: { type: String, default: '' },
    population: { type: String, default: '' },
    languages: { type: String, default: '' },
    currency: { type: String, default: 'NPR (Nepalese Rupee)' },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    image: { type: String, required: true },
    gallery: [{ type: String }],
    whyVisit: [{ type: String }],
    seasons: [seasonSchema],
    highlights: [highlightSchema],
    mapQuery: { type: String, default: '' },
    isPopular: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    attractions: { type: [attractionSchema], default: [] },
    estimatedDailyBudget: { type: Number, default: null, min: 0 },
    bestMonths: {
      type: [{ type: Number, min: 1, max: 12 }],
      default: [],
    },
  },
  { timestamps: true }
);

export default mongoose.model('Destination', destinationSchema);
