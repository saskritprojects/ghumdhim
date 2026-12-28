import mongoose from 'mongoose';
import { cancellationPolicyFields } from './CancellationPolicy.js';

const roomSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: [
        'Standard',
        'Single',
        'Double',
        'Twin',
        'Deluxe',
        'Suite',
        'Family',
        'Dorm',
      ],
      default: 'Standard',
    },
    pricePerNight: { type: Number, required: true, min: 0 },
    capacity: { type: Number, required: true, min: 1, default: 2 },
    amenities: [{ type: String }],
    images: [{ type: String }],
    totalCount: { type: Number, default: 1, min: 1 },
    blockedDates: [{ type: Date }],
  },
  { _id: true }
);

const nearbySchema = new mongoose.Schema(
  {
    name: String,
    distance: String,
    type: { type: String, default: 'place' },
  },
  { _id: false }
);

const hotelSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    destination: { type: String, required: true, trim: true },
    destinationRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Destination',
      default: null,
    },
    location: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    about: { type: String, default: '' },
    image: { type: String, required: true },
    gallery: [{ type: String }],
    pricePerNight: { type: Number, required: true, min: 0 },
    stars: { type: Number, required: true, min: 1, max: 5 },
    rating: { type: Number, required: true, min: 0, max: 5, default: 0 },
    reviewCount: { type: Number, default: 0 },
    propertyType: {
      type: String,
      enum: ['Hotel', 'Resort', 'Boutique Hotel', 'Guest House', 'Homestay'],
      default: 'Hotel',
    },
    amenities: [{ type: String }],
    highlights: [{ type: String }],
    nearby: [nearbySchema],
    verified: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    rooms: { type: [roomSchema], default: [] },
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

export default mongoose.model('Hotel', hotelSchema);
