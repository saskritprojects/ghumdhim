import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, default: null, select: false },
    phone: { type: String, default: '' },
    avatar: { type: String, default: '' },
    googleAvatar: { type: String, default: '' },
    role: {
      type: String,
      enum: ['tourist', 'hotel', 'guide', 'activity', 'admin'],
      default: 'tourist',
    },
    verificationStatus: {
      type: String,
      enum: ['none', 'pending', 'verified', 'rejected', 'suspended'],
      default: 'none',
    },
    verificationNotes: { type: String, default: '' },
    suspensionReason: { type: String, default: '', trim: true },
    businessName: { type: String, default: '', trim: true },
    kycCitizenshipPhoto: { type: String, default: '' },
    kycBusinessPhoto: { type: String, default: '' },
    kycBusinessDocType: {
      type: String,
      enum: ['', 'pan', 'guide_card'],
      default: '',
    },
    kycSubmittedAt: { type: Date, default: null },
    authProviders: {
      type: [
        {
          type: String,
          enum: ['local', 'google'],
        },
      ],
      default: ['local'],
    },
    googleId: { type: String, default: null, index: true },
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationToken: { type: String, default: null, select: false },
    emailVerificationExpires: { type: Date, default: null, select: false },
    emailVerificationOtp: { type: String, default: null, select: false },
    emailVerificationOtpExpires: { type: Date, default: null, select: false },
    emailVerificationOtpAttempts: { type: Number, default: 0, select: false },
    passwordResetToken: { type: String, default: null, select: false },
    passwordResetExpires: { type: Date, default: null, select: false },
    nationality: { type: String, default: '', trim: true },
    location: { type: String, default: '', trim: true },
    locationLat: { type: Number, default: null },
    locationLng: { type: Number, default: null },
    interests: {
      type: [
        {
          type: String,
          enum: [
            'trekking',
            'hiking',
            'adventure',
            'nature',
            'culture',
            'food',
            'wildlife',
            'photography',
            'historical',
            'mountains',
            'lakes',
            'waterfalls',
            'festivals',
          ],
        },
      ],
      default: [],
    },
    travelStyle: {
      type: String,
      enum: [
        '',
        'budget',
        'balanced',
        'comfort',
        'luxury',
        'backpacker',
        'adventure',
        'nature',
        'cultural',
        'religious',
        'relaxation',
        'romantic',
        'family',
        'solo',
      ],
      default: '',
    },
    /** Bumped to invalidate all existing JWTs for this user. */
    tokenVersion: { type: Number, default: 0 },
    adminQueueSeen: {
      verifications: { type: Date, default: null },
      listings: { type: Date, default: null },
      bookings: { type: Date, default: null },
      reports: { type: Date, default: null },
      support: { type: Date, default: null },
      contacts: { type: Date, default: null },
      hotelOffers: { type: Date, default: null },
    },
    sidebarSeen: {
      payments: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    phone: this.phone,
    avatar: this.avatar,
    googleAvatar: this.googleAvatar || '',
    role: this.role,
    verificationStatus: this.verificationStatus || 'none',
    verificationNotes: this.verificationNotes || '',
    suspensionReason: this.suspensionReason || '',
    businessName: this.businessName || '',
    kycCitizenshipPhoto: this.kycCitizenshipPhoto || '',
    kycBusinessPhoto: this.kycBusinessPhoto || '',
    kycBusinessDocType: this.kycBusinessDocType || '',
    kycSubmittedAt: this.kycSubmittedAt || null,
    authProviders: this.authProviders || [],
    isEmailVerified: this.isEmailVerified,
    hasPassword: Boolean(this.password),
    nationality: this.nationality || '',
    location: this.location || '',
    locationLat: this.locationLat ?? null,
    locationLng: this.locationLng ?? null,
    interests: this.interests || [],
    travelStyle: this.travelStyle || '',
    tokenVersion: this.tokenVersion || 0,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

userSchema.methods.comparePassword = async function comparePassword(plain) {
  if (!this.password) return false;
  return bcrypt.compare(plain, this.password);
};

userSchema.statics.hashPassword = async function hashPassword(plain) {
  return bcrypt.hash(plain, 10);
};

export default mongoose.model('User', userSchema);
