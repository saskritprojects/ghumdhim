import mongoose from 'mongoose';
import { cancellationPolicyFields } from './CancellationPolicy.js';

const packageSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    destination: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    image: { type: String, required: true },
    inclusions: { type: [String], default: [] },
    exclusions: { type: [String], default: [] },
    tripType: {
      type: String,
      enum: [
        'Adventure',
        'Cultural',
        'Nature & Scenic',
        'Family Friendly',
        'Honeymoon',
        'Luxury',
      ],
      required: true,
    },
    badge: {
      type: String,
      enum: ['Bestseller', 'Popular', 'Adventure', 'Scenic', 'Luxury', 'Cultural', ''],
      default: '',
    },
    difficulty: {
      type: String,
      enum: ['Easy', 'Moderate', 'Challenging', 'Extreme'],
      default: 'Moderate',
    },
    durationLabel: { type: String, required: true },
    durationDays: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    maxTravellers: { type: Number, default: null, min: 1 },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    isPopular: { type: Boolean, default: false },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    hotelRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Hotel', default: null },
    guideRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Guide', default: null },
    activityRefs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Activity' }],
    destinations: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Destination',
      },
    ],
    availabilityDates: [{ type: Date }],
    includedAccommodation: { type: String, default: '' },
    includedGuide: { type: String, default: '' },
    itinerary: {
      type: [
        {
          day: { type: Number, min: 1 },
          title: { type: String, default: '' },
          summary: { type: String, default: '' },
        },
      ],
      default: [],
    },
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

export default mongoose.model('Package', packageSchema);
