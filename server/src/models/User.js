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
    businessName: { type: String, default: '', trim: true },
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
            'adventure',
            'nature',
            'culture',
            'food',
            'wildlife',
          ],
        },
      ],
      default: [],
    },
    travelStyle: {
      type: String,
      enum: ['', 'budget', 'balanced', 'comfort', 'luxury', 'backpacker'],
      default: '',
    },
    /** Bumped to invalidate all existing JWTs for this user. */
    tokenVersion: { type: Number, default: 0 },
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
    businessName: this.businessName || '',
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
