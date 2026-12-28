import mongoose from 'mongoose';
import { cancellationPolicyFields } from './CancellationPolicy.js';

const capacitySchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    capacity: { type: Number, required: true, min: 0 },
    booked: { type: Number, default: 0, min: 0 },
  },
  { _id: false }
);

const activitySchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    destination: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    image: { type: String, required: true },
    category: {
      type: String,
      enum: [
        'Adventure',
        'Outdoor',
        'Culture',
        'Wellness',
        'Water Activities',
        'Wildlife',
        'Food & Drink',
        'Photography',
        'Family Friendly',
      ],
      required: true,
    },
    difficulty: {
      type: String,
      enum: ['Easy', 'Moderate', 'Challenging', 'Extreme'],
      default: 'Moderate',
    },
    duration: { type: String, required: true },
    durationHours: { type: Number, default: null },
    price: { type: Number, required: true, min: 0 },
    rating: { type: Number, required: true, min: 0, max: 5, default: 0 },
    reviewCount: { type: Number, default: 0 },
    isPopular: { type: Boolean, default: false },
    verified: { type: Boolean, default: false },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    maxParticipants: { type: Number, default: null, min: 1 },
    timeSlots: [{ type: String, trim: true }],
    highlights: [{ type: String }],
    includes: [{ type: String }],
    excludes: [{ type: String }],
    capacityPerDate: { type: [capacitySchema], default: [] },
    cancellationPolicy: {
      type: new mongoose.Schema(cancellationPolicyFields, { _id: false }),
      default: () => ({}),
    },
    listingStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'suspended'],
      default: 'pending',
    },
    statusBeforeHidden: {
      type: String,
      enum: ['pending', 'approved', 'rejected', null],
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Activity', activitySchema);
