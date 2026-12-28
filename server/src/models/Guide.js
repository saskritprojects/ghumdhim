import mongoose from 'mongoose';
import { cancellationPolicyFields } from './CancellationPolicy.js';

const SPECIALIZATIONS = [
  'Trekking',
  'Cultural',
  'Adventure',
  'Wildlife',
  'City',
  'Photography',
];

const guideSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    specialization: {
      type: String,
      enum: [...SPECIALIZATIONS, ''],
      default: '',
    },
    location: { type: String, default: '', trim: true },
    languages: [{ type: String, trim: true }],
    experienceYears: { type: Number, required: true, min: 0 },
    bio: { type: String, default: '' },
    image: { type: String, required: true },
    rating: { type: Number, required: true, min: 0, max: 5, default: 0 },
    reviewCount: { type: Number, default: 0 },
    verified: { type: Boolean, default: false },
    isTopRated: { type: Boolean, default: false },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    destinations: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Destination',
      },
    ],
    dailyRate: { type: Number, default: null, min: 0 },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    unavailableDates: [{ type: Date }],
    meetingPointDefault: { type: String, default: '' },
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

// A guide is one person: an account can own at most one guide listing.
guideSchema.index(
  { owner: 1 },
  {
    unique: true,
    partialFilterExpression: { owner: { $type: 'objectId' } },
  }
);

export { SPECIALIZATIONS };
export default mongoose.model('Guide', guideSchema);
