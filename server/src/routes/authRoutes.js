import { Router } from 'express';
import crypto from 'crypto';
import User from '../models/User.js';
import Guide from '../models/Guide.js';
import {
  getGoogleUserFromAccessToken,
  requireAuth,
  loadUser,
  requireRole,
  blockWritesIfSuspended,
  signToken,
  verifyGoogleIdToken,
} from '../utils/auth.js';
import {
  isKycComplete,
  normalizeKycPhoto,
  serializeKyc,
} from '../utils/kyc.js';
import { syncProviderListings } from '../services/providerVerification.js';
import { createTokenPair, hashToken } from '../utils/tokens.js';
import {
  sendPasswordResetEmail,
  sendVerificationEmail,
} from '../utils/mailer.js';
import { PUBLIC_ROLES, isProviderRole } from '../utils/roles.js';
import {
  normalizeGooglePicture,
  normalizeAvatarValue,
  validateAvatar,
} from '../utils/images.js';
import { pinFromPlace } from '../services/weatherService.js';
import { notifyAdmins } from '../utils/adminNotify.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[+\d][\d\s()-]{6,19}$/;

const ROLE_LABELS = {
  tourist: 'Tourist',
  hotel: 'Hotel Owner',
  guide: 'Tour Guide',
  activity: 'Activity Provider',
  admin: 'Admin',
};

function roleLabel(role) {
  return ROLE_LABELS[role] || 'an existing account type';
}

function signupConflictMessage(existingRole, attemptedRole, via = 'email') {
  const existing = roleLabel(existingRole);
  const attempted = roleLabel(attemptedRole);
  const account = via === 'google' ? 'Google account' : 'email';

  if (attemptedRole && existingRole && existingRole !== attemptedRole) {
    return `This ${account} is already registered as a ${existing}. You cannot sign up as a ${attempted} with the same ${account}. Please log in instead, or use a different ${account}.`;
  }

  return `This ${account} is already registered as a ${existing}. Please log in instead.`;
}

function addProvider(user, provider) {
  const providers = new Set(user.authProviders || []);
  providers.add(provider);
  user.authProviders = [...providers];
}

function validatePassword(password) {
  if (!password || password.length < 8) {
    return 'Password must be at least 8 characters';
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include letters and numbers';
  }
  return null;
}

function normalizeRole(role) {
  const value = String(role || 'tourist').toLowerCase().trim();
  if (!PUBLIC_ROLES.includes(value)) return null;
  return value;
}

function providerDefaults(role) {
  if (!isProviderRole(role)) {
    return { verificationStatus: 'none' };
  }
  return { verificationStatus: 'none' };
}

async function issueEmailVerification(user) {
  const { raw, hash } = createTokenPair();
  const otp = String(crypto.randomInt(100000, 1000000));
  user.emailVerificationToken = hash;
  user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
  user.emailVerificationOtp = hashToken(otp);
  user.emailVerificationOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
  user.emailVerificationOtpAttempts = 0;
  await user.save();
  await sendVerificationEmail({
    name: user.name,
    email: user.email,
    token: raw,
    otp,
  });
}

function applyProviderSignupFields(user, { role, phone, businessName }) {
  if (!isProviderRole(role)) return;
  if (phone) user.phone = phone;
  if (businessName) user.businessName = businessName;
  // Only move tourists into a provider queue; never downgrade or swap roles.
  if (user.role === 'tourist' && user.verificationStatus === 'none') {
    user.role = role;
    user.verificationStatus = 'none';
  } else if (user.role === role && !user.businessName && businessName) {
    user.businessName = businessName;
  }
}

async function upsertGoogleUser(profile, options = {}) {
  const email = profile.email?.toLowerCase()?.trim();
  if (!email) {
    throw new Error('Google account did not return an email address');
  }

  const hasSignupRole =
    options.role != null && String(options.role).trim() !== '';
  const role = normalizeRole(options.role) || 'tourist';
  const phone = String(options.phone || '').trim();
  const businessName = String(options.businessName || '').trim();

  if (hasSignupRole && !normalizeRole(options.role)) {
    const err = new Error('Select a valid account type');
    err.status = 400;
    err.errors = { role: 'Select a valid account type' };
    throw err;
  }

  if (phone && !PHONE_RE.test(phone)) {
    const err = new Error('Enter a valid phone number or leave it blank');
    err.status = 400;
    err.errors = { phone: 'Enter a valid phone number or leave it blank' };
    throw err;
  }

  let user = await User.findOne({
    $or: [{ email }, ...(profile.sub ? [{ googleId: profile.sub }] : [])],
  }).select('+password');

  let linkedExisting = false;

  if (user) {
    if (hasSignupRole && user.role !== role) {
      const message = signupConflictMessage(user.role, role, 'google');
      const err = new Error(message);
      err.status = 409;
      err.code = 'ROLE_CONFLICT';
      err.errors = { email: message, role: message };
      err.existingRole = user.role;
      throw err;
    }

    linkedExisting = Boolean(user.password) && !user.googleId;
    user.name = profile.name || user.name || email.split('@')[0];
    if (profile.picture) {
      const googleAvatar = normalizeGooglePicture(profile.picture);
      user.googleAvatar = googleAvatar;
      user.avatar = googleAvatar;
    }
    user.googleId = profile.sub || user.googleId;
    addProvider(user, 'google');
    user.isEmailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;
    if (phone && !user.phone) user.phone = phone;
    if (hasSignupRole) {
      applyProviderSignupFields(user, { role, phone, businessName });
    }
    await user.save();
  } else {
    const defaults = providerDefaults(role);
    user = await User.create({
      name: profile.name || email.split('@')[0],
      email,
      phone: phone || '',
      avatar: normalizeGooglePicture(profile.picture) || '',
      googleAvatar: normalizeGooglePicture(profile.picture) || '',
      googleId: profile.sub || null,
      authProviders: ['google'],
      isEmailVerified: true,
      role,
      businessName: isProviderRole(role) ? businessName : '',
      ...defaults,
    });
  }

  return { user, linkedExisting };
}

router.post('/check-email', async (req, res) => {
  try {
    const { email, intent, role: rawRole } = req.body;
    if (!email?.trim() || !EMAIL_RE.test(email.trim())) {
      return res.status(400).json({
        message: 'A valid email is required',
        errors: { email: 'Enter a valid email address' },
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const attemptedRole = normalizeRole(rawRole);
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user) {
      return res.json({
        exists: false,
        intent: intent || 'signup',
      });
    }

    const payload = {
      exists: true,
      hasPassword: Boolean(user.password),
      hasGoogle: user.authProviders?.includes('google') || Boolean(user.googleId),
      isEmailVerified: user.isEmailVerified,
      role: user.role,
      roleLabel: roleLabel(user.role),
      intent: intent || 'signup',
    };

    if (intent === 'login') {
      if (!user.password && payload.hasGoogle) {
        payload.message =
          'This email is registered with Google. Please continue with Google.';
      } else if (!user.isEmailVerified && user.password) {
        payload.message =
          'This email is registered but not verified yet. Check your inbox or resend verification.';
      }
    } else if (intent === 'signup') {
      if (user.password && user.isEmailVerified) {
        payload.code =
          attemptedRole && attemptedRole !== user.role
            ? 'ROLE_CONFLICT'
            : 'EMAIL_EXISTS';
        payload.message = signupConflictMessage(
          user.role,
          attemptedRole || user.role,
          'email'
        );
      } else if (!user.password && payload.hasGoogle) {
        if (attemptedRole && attemptedRole !== user.role) {
          payload.code = 'ROLE_CONFLICT';
          payload.message = signupConflictMessage(
            user.role,
            attemptedRole,
            'google'
          );
        } else {
          payload.message = `This email is linked to Google as a ${roleLabel(user.role)}. Sign in with Google or add a password here.`;
        }
      } else if (user.password && !user.isEmailVerified) {
        if (attemptedRole && attemptedRole !== user.role) {
          payload.code = 'ROLE_CONFLICT';
          payload.message = signupConflictMessage(
            user.role,
            attemptedRole,
            'email'
          );
        } else {
          payload.message = `This email is pending verification as a ${roleLabel(user.role)}. Check your inbox or log in to resend.`;
        }
      }
    }

    res.json(payload);
  } catch (error) {
    console.error('Check email failed:', error.message);
    res.status(500).json({ message: 'Could not check email. Try again.' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password, role: rawRole, businessName } =
      req.body;
    const errors = {};

    if (!name?.trim() || name.trim().length < 2) {
      errors.name = 'Full name is required (min 2 characters)';
    }
    if (!email?.trim() || !EMAIL_RE.test(email.trim())) {
      errors.email = 'A valid email is required';
    }
    const cleanPhone = String(phone || '').trim();
    const cleanBusinessName = String(businessName || '').trim();
    if (cleanPhone && !PHONE_RE.test(cleanPhone)) {
      errors.phone = 'Enter a valid phone number or leave it blank';
    }
    const passwordError = validatePassword(password);
    if (passwordError) errors.password = passwordError;

    const role = normalizeRole(rawRole);
    if (!role) {
      errors.role = 'Select a valid account type';
    }

    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail }).select(
      '+password +emailVerificationToken +emailVerificationExpires'
    );

    if (existing) {
      if (existing.password && existing.isEmailVerified) {
        const message = signupConflictMessage(existing.role, role, 'email');
        return res.status(409).json({
          message,
          code:
            existing.role !== role ? 'ROLE_CONFLICT' : 'EMAIL_EXISTS',
          existingRole: existing.role,
          errors: {
            email: message,
          },
        });
      }

      if (!existing.password && existing.authProviders?.includes('google')) {
        if (existing.role !== role) {
          const message = signupConflictMessage(existing.role, role, 'google');
          return res.status(409).json({
            message,
            code: 'ROLE_CONFLICT',
            existingRole: existing.role,
            errors: {
              email: message,
            },
          });
        }

        existing.name = name.trim();
        if (cleanPhone) existing.phone = cleanPhone;
        existing.password = await User.hashPassword(password);
        addProvider(existing, 'local');
        existing.isEmailVerified = true;
        applyProviderSignupFields(existing, {
          role,
          phone: cleanPhone,
          businessName: cleanBusinessName,
        });
        await existing.save();

        const token = signToken(existing);
        return res.status(200).json({
          message:
            'Password added to your Google account. You can now log in with email too.',
          token,
          user: existing.toSafeJSON(),
          linked: true,
          requiresVerification: false,
        });
      }

      if (existing.password && !existing.isEmailVerified) {
        if (existing.role !== role) {
          const message = signupConflictMessage(existing.role, role, 'email');
          return res.status(409).json({
            message,
            code: 'ROLE_CONFLICT',
            existingRole: existing.role,
            errors: {
              email: message,
            },
          });
        }

        existing.name = name.trim();
        if (cleanPhone) existing.phone = cleanPhone;
        existing.password = await User.hashPassword(password);
        await issueEmailVerification(existing);
        return res.status(200).json({
          message:
            'Account already pending verification. We sent a fresh verification email.',
          requiresVerification: true,
          email: existing.email,
        });
      }

      const message = signupConflictMessage(existing.role, role, 'email');
      return res.status(409).json({
        message,
        code: existing.role !== role ? 'ROLE_CONFLICT' : 'EMAIL_EXISTS',
        existingRole: existing.role,
        errors: {
          email: message,
        },
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      phone: cleanPhone || '',
      password: await User.hashPassword(password),
      authProviders: ['local'],
      role,
      businessName: isProviderRole(role) ? cleanBusinessName : '',
      ...providerDefaults(role),
      isEmailVerified: false,
    });

    try {
      await issueEmailVerification(user);
    } catch (mailError) {
      console.error('Verification email failed:', mailError.message);
      await User.deleteOne({ _id: user._id });
      return res.status(503).json({
        message:
          'Could not send verification email. Please try again in a moment.',
      });
    }

    res.status(201).json({
      message:
        'Account created. Check your email for the verification link or 6-digit code.',
      requiresVerification: true,
      email: user.email,
    });
  } catch (error) {
    console.error('Register failed:', error.message);
    res.status(500).json({ message: 'Could not create account. Try again.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const errors = {};

    if (!email?.trim() || !EMAIL_RE.test(email.trim())) {
      errors.email = 'A valid email is required';
    }
    if (!password) errors.password = 'Password is required';

    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select('+password');

    if (!user) {
      return res.status(401).json({
        message: 'No account found with this email. Please sign up first.',
        code: 'EMAIL_NOT_FOUND',
        errors: {
          email: 'No account found with this email. Please sign up first.',
        },
      });
    }

    if (!user.password) {
      return res.status(401).json({
        message:
          'This email is registered with Google. Please continue with Google, or set a password from signup.',
        code: 'GOOGLE_ONLY',
        errors: {
          email:
            'This email uses Google sign-in. Continue with Google or create a password on the signup page.',
        },
      });
    }

    const match = await user.comparePassword(password);
    if (!match) {
      return res.status(401).json({
        message: 'Incorrect password. Please try again.',
        code: 'INVALID_PASSWORD',
        errors: { password: 'Incorrect password. Please try again.' },
      });
    }

    if (!user.isEmailVerified) {
      return res.status(403).json({
        message:
          'Please verify your email before logging in. Use the link or 6-digit code in your inbox.',
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email,
      });
    }

    const token = signToken(user);
    res.json({
      message: 'Logged in successfully',
      token,
      user: user.toSafeJSON(),
    });
  } catch (error) {
    console.error('Login failed:', error.message);
    res.status(500).json({ message: 'Login failed. Please try again.' });
  }
});

router.post('/google', async (req, res) => {
  try {
    const { credential, accessToken, role, phone, businessName } = req.body;

    if (!credential && !accessToken) {
      return res.status(400).json({
        message: 'Google credential or access token is required.',
      });
    }

    let profile;
    if (credential) {
      profile = await verifyGoogleIdToken(credential);
    } else {
      const info = await getGoogleUserFromAccessToken(accessToken);
      profile = {
        sub: info.sub,
        email: info.email,
        name: info.name,
        picture: info.picture,
        email_verified: info.email_verified,
      };
    }

    const { user, linkedExisting } = await upsertGoogleUser(profile, {
      role,
      phone,
      businessName,
    });
    const token = signToken(user);

    res.json({
      message: linkedExisting
        ? 'Google connected to your existing account'
        : 'Google authentication successful',
      token,
      user: user.toSafeJSON(),
      linked: linkedExisting,
    });
  } catch (error) {
    console.error('Google auth failed:', error.message);
    const status = error.status && error.status >= 400 ? error.status : 401;
    const passThrough =
      status === 400 || status === 409 || Boolean(error.code);
    res.status(status).json({
      message: passThrough
        ? error.message
        : 'Google authentication failed. Please try again.',
      code: error.code || undefined,
      existingRole: error.existingRole || undefined,
      error: error.message,
      errors: error.errors || undefined,
    });
  }
});

router.post('/verify-email', async (req, res) => {
  try {
    const { token } = req.body;
    if (!token?.trim()) {
      return res.status(400).json({ message: 'Verification token is required.' });
    }

    const hashed = hashToken(token.trim());
    const user = await User.findOne({
      emailVerificationToken: hashed,
      emailVerificationExpires: { $gt: new Date() },
    }).select(
      '+password +emailVerificationToken +emailVerificationExpires'
    );

    if (!user) {
      return res.status(400).json({
        message: 'Invalid or expired verification link. Please request a new one.',
        code: 'INVALID_TOKEN',
      });
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;
    user.emailVerificationOtp = null;
    user.emailVerificationOtpExpires = null;
    user.emailVerificationOtpAttempts = 0;
    await user.save();

    const authToken = signToken(user);
    res.json({
      message: 'Email verified successfully. You are now logged in.',
      token: authToken,
      user: user.toSafeJSON(),
    });
  } catch (error) {
    console.error('Verify email failed:', error.message);
    res.status(500).json({ message: 'Could not verify email. Try again.' });
  }
});

router.post('/verify-email-otp', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const otp = String(req.body?.otp || '').replace(/\D/g, '');
    if (!EMAIL_RE.test(email) || !/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        message: 'Enter your email and the 6-digit verification code.',
      });
    }

    const user = await User.findOne({ email }).select(
      '+password +emailVerificationToken +emailVerificationExpires +emailVerificationOtp +emailVerificationOtpExpires +emailVerificationOtpAttempts'
    );
    if (!user || user.isEmailVerified || !user.password) {
      return res.status(400).json({ message: 'Invalid or expired verification code.' });
    }
    if (
      !user.emailVerificationOtp ||
      !user.emailVerificationOtpExpires ||
      user.emailVerificationOtpExpires <= new Date()
    ) {
      return res.status(400).json({
        message: 'This code has expired. Request a new verification email.',
        code: 'OTP_EXPIRED',
      });
    }
    if ((user.emailVerificationOtpAttempts || 0) >= 5) {
      return res.status(429).json({
        message: 'Too many incorrect attempts. Request a new code.',
        code: 'OTP_LOCKED',
      });
    }
    if (hashToken(otp) !== user.emailVerificationOtp) {
      user.emailVerificationOtpAttempts =
        (user.emailVerificationOtpAttempts || 0) + 1;
      await user.save();
      return res.status(400).json({ message: 'The verification code is incorrect.' });
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;
    user.emailVerificationOtp = null;
    user.emailVerificationOtpExpires = null;
    user.emailVerificationOtpAttempts = 0;
    await user.save();

    const authToken = signToken(user);
    return res.json({
      message: 'Email verified successfully. You are now logged in.',
      token: authToken,
      user: user.toSafeJSON(),
    });
  } catch (error) {
    console.error('Verify email OTP failed:', error.message);
    return res.status(500).json({ message: 'Could not verify the code. Try again.' });
  }
});

router.post('/resend-verification', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email?.trim() || !EMAIL_RE.test(email.trim())) {
      return res.status(400).json({ message: 'A valid email is required.' });
    }

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select('+emailVerificationToken +emailVerificationExpires +password');

    // Always return a generic success to avoid email enumeration
    const okPayload = {
      message:
        'If an unverified account exists for that email, a verification link and code have been sent.',
    };

    if (!user || user.isEmailVerified || !user.password) {
      return res.json(okPayload);
    }

    try {
      await issueEmailVerification(user);
    } catch (mailError) {
      console.error('Resend verification failed:', mailError.message);
      return res.status(503).json({
        message: 'Could not send verification email. Please try again later.',
      });
    }

    res.json(okPayload);
  } catch (error) {
    console.error('Resend verification failed:', error.message);
    res.status(500).json({ message: 'Could not resend verification email.' });
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email?.trim() || !EMAIL_RE.test(email.trim())) {
      return res.status(400).json({ message: 'A valid email is required.' });
    }

    const okPayload = {
      message:
        'If an account exists for that email, password reset instructions have been sent.',
    };

    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select('+password +passwordResetToken +passwordResetExpires');

    if (!user || !user.password) {
      return res.json(okPayload);
    }

    const { raw, hash } = createTokenPair();
    user.passwordResetToken = hash;
    user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();

    try {
      await sendPasswordResetEmail({
        name: user.name,
        email: user.email,
        token: raw,
      });
    } catch (mailError) {
      console.error('Password reset email failed:', mailError.message);
      user.passwordResetToken = null;
      user.passwordResetExpires = null;
      await user.save();
      return res.status(503).json({
        message: 'Could not send reset email. Please try again later.',
      });
    }

    res.json(okPayload);
  } catch (error) {
    console.error('Forgot password failed:', error.message);
    res.status(500).json({ message: 'Could not process password reset.' });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token?.trim()) {
      return res.status(400).json({ message: 'Reset token is required.' });
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: { password: passwordError },
      });
    }

    const hashed = hashToken(token.trim());
    const user = await User.findOne({
      passwordResetToken: hashed,
      passwordResetExpires: { $gt: new Date() },
    }).select('+password +passwordResetToken +passwordResetExpires');

    if (!user) {
      return res.status(400).json({
        message: 'Invalid or expired reset link. Please request a new one.',
        code: 'INVALID_TOKEN',
      });
    }

    user.password = await User.hashPassword(password);
    user.passwordResetToken = null;
    user.passwordResetExpires = null;
    addProvider(user, 'local');
    // Resetting password via email proves ownership
    user.isEmailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;
    await user.save();

    res.json({
      message: 'Password updated successfully. You can now log in.',
    });
  } catch (error) {
    console.error('Reset password failed:', error.message);
    res.status(500).json({ message: 'Could not reset password. Try again.' });
  }
});

router.get('/me', async (req, res) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;

    if (!token) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const jwt = await import('jsonwebtoken');
    const decoded = jwt.default.verify(
      token,
      process.env.JWT_SECRET || 'ghumdhim_dev_secret'
    );

    const user = await User.findById(decoded.sub).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const tokenVersion = user.tokenVersion || 0;
    if (
      decoded.tv !== undefined &&
      Number(decoded.tv) !== Number(tokenVersion)
    ) {
      return res.status(401).json({
        message: 'Session revoked. Please log in again.',
        code: 'SESSION_REVOKED',
      });
    }

    if (!user.isEmailVerified) {
      return res.status(403).json({
        message: 'Email not verified',
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email,
      });
    }

    res.json({ user: user.toSafeJSON() });
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
});

router.get(
  '/kyc',
  requireAuth,
  loadUser,
  requireRole('hotel', 'guide', 'activity'),
  async (req, res) => {
    res.json({
      kyc: serializeKyc(req.user),
      verificationStatus: req.user.verificationStatus || 'none',
      verificationNotes: req.user.verificationNotes || '',
    });
  }
);

router.put(
  '/kyc',
  requireAuth,
  loadUser,
  requireRole('hotel', 'guide', 'activity'),
  blockWritesIfSuspended,
  async (req, res) => {
    try {
      const user = req.user;
      const alreadySubmitted =
        Boolean(user.kycSubmittedAt) || isKycComplete(user);
      if (user.verificationStatus === 'verified') {
        return res.status(400).json({
          message: 'KYC is already verified and cannot be edited',
        });
      }
      if (user.verificationStatus === 'pending' && alreadySubmitted) {
        return res.status(400).json({
          message: 'KYC is already submitted and locked until admin review',
        });
      }
      const citizenship = normalizeKycPhoto(req.body?.kycCitizenshipPhoto);
      const business = normalizeKycPhoto(req.body?.kycBusinessPhoto);
      const docType = 'pan';

      if (!citizenship) {
        return res
          .status(400)
          .json({ message: 'Upload a photo of your citizenship document' });
      }
      if (!business) {
        return res.status(400).json({
          message:
            user.role === 'guide'
              ? 'Upload a photo of your guide PAN or guide card'
              : user.role === 'hotel'
                ? 'Upload a photo of your hotel PAN'
                : 'Upload a photo of your activity PAN',
        });
      }

      user.kycCitizenshipPhoto = citizenship;
      user.kycBusinessPhoto = business;
      user.kycBusinessDocType = docType;
      user.kycSubmittedAt = new Date();
      if (!['verified', 'suspended'].includes(user.verificationStatus)) {
        user.verificationStatus = 'pending';
      }
      if (user.verificationStatus === 'pending') {
        user.verificationNotes = '';
      }
      await user.save();
      await syncProviderListings(user, user.verificationStatus);
      await notifyAdmins({
        title: 'KYC submitted',
        message: `${user.name} submitted KYC for review.`,
        type: 'verification',
        link: '/admin/verifications',
      });

      res.json({
        message: 'KYC documents submitted for review',
        kyc: serializeKyc(user),
        user: user.toSafeJSON(),
        kycComplete: isKycComplete(user),
      });
    } catch (error) {
      res.status(500).json({ message: error.message || 'Could not save KYC' });
    }
  }
);

/** Limited public card for chat partners (name / avatar / role). */
router.get('/users/:id/public', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.params.id).lean();
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json({
      user: {
        id: String(user._id),
        name: user.name || 'Traveller',
        avatar: user.avatar || '',
        role: user.role,
        businessName: user.businessName || '',
        nationality: user.nationality || '',
        location: user.location || '',
        interests: user.interests || [],
        travelStyle: user.travelStyle || '',
      },
    });
  } catch {
    res.status(500).json({ message: 'Could not load profile' });
  }
});

const INTEREST_OPTIONS = [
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
];
const TRAVEL_STYLES = [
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
];

router.put('/profile', requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.auth.sub).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const {
      name,
      phone,
      nationality,
      location,
      locationLat,
      locationLng,
      interests,
      travelStyle,
      avatar,
      businessName,
    } = req.body;
    const errors = {};

    if (name !== undefined) {
      if (!String(name).trim() || String(name).trim().length < 2) {
        errors.name = 'Full name is required (min 2 characters)';
      } else {
        user.name = String(name).trim();
      }
    }

    if (user.role === 'guide') {
      user.businessName = String(user.name || '').trim().slice(0, 120);
    } else if (businessName !== undefined && isProviderRole(user.role)) {
      const value = String(businessName || '').trim();
      if (!value) {
        errors.businessName = 'Business or professional name is required';
      } else {
        user.businessName = value.slice(0, 120);
      }
    }

    if (phone !== undefined) {
      const value = String(phone).trim();
      if (value && !PHONE_RE.test(value)) {
        errors.phone = 'Enter a valid phone number or leave it blank';
      } else {
        user.phone = value;
      }
    }

    if (nationality !== undefined) {
      user.nationality = String(nationality || '').trim().slice(0, 80);
    }

    if (location !== undefined) {
      user.location = String(location || '').trim().slice(0, 160);
    }

    if (locationLat !== undefined) {
      if (locationLat === null || locationLat === '') {
        user.locationLat = null;
      } else {
        const lat = Number(locationLat);
        if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
          errors.locationLat = 'Invalid latitude';
        } else {
          user.locationLat = lat;
        }
      }
    }

    if (locationLng !== undefined) {
      if (locationLng === null || locationLng === '') {
        user.locationLng = null;
      } else {
        const lng = Number(locationLng);
        if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
          errors.locationLng = 'Invalid longitude';
        } else {
          user.locationLng = lng;
        }
      }
    }

    const gpsCoordsProvided =
      locationLat != null &&
      locationLat !== '' &&
      locationLng != null &&
      locationLng !== '';
    if (
      !gpsCoordsProvided &&
      user.location &&
      (location !== undefined ||
        user.locationLat == null ||
        user.locationLng == null)
    ) {
      const pin = await pinFromPlace(user.location);
      if (pin) {
        user.locationLat = pin.latitude;
        user.locationLng = pin.longitude;
      }
    }

    if (avatar !== undefined) {
      const avatarError = validateAvatar(avatar);
      if (avatarError) {
        errors.avatar = avatarError;
      } else {
        user.avatar = normalizeAvatarValue(avatar) || '';
      }
    }

    if (interests !== undefined) {
      if (!Array.isArray(interests)) {
        errors.interests = 'Interests must be an array';
      } else {
        user.interests = interests
          .map((item) => String(item).toLowerCase())
          .filter((item) => INTEREST_OPTIONS.includes(item));
      }
    }

    if (travelStyle !== undefined) {
      const style = String(travelStyle || '').toLowerCase();
      if (style && !TRAVEL_STYLES.includes(style)) {
        errors.travelStyle = 'Invalid travel style';
      } else {
        user.travelStyle = style;
      }
    }

    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    await user.save();

    // A guide has one identity: mirror the account name/photo onto the listing.
    if (user.role === 'guide') {
      const listingPatch = { name: user.name };
      if (user.avatar) listingPatch.image = user.avatar;
      await Guide.updateMany({ owner: user._id }, listingPatch);
    }

    res.json({
      message: 'Profile updated successfully',
      user: user.toSafeJSON(),
    });
  } catch (error) {
    console.error('Profile update failed:', error.message);
    res.status(500).json({ message: 'Could not update profile' });
  }
});

router.put('/email', requireAuth, async (req, res) => {
  try {
    const nextEmail = String(req.body?.email || '')
      .trim()
      .toLowerCase();
    const password = String(req.body?.password || '');
    const errors = {};

    if (!nextEmail || !EMAIL_RE.test(nextEmail)) {
      errors.email = 'Enter a valid email address';
    }

    const user = await User.findById(req.auth.sub).select('+password');
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (user.password) {
      if (!password) errors.password = 'Current password is required';
      else {
        const match = await user.comparePassword(password);
        if (!match) errors.password = 'Incorrect password';
      }
    }

    if (nextEmail && nextEmail === user.email) {
      errors.email = 'Enter a different email address';
    }

    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    const taken = await User.findOne({
      email: nextEmail,
      _id: { $ne: user._id },
    }).select('_id');
    if (taken) {
      return res.status(409).json({
        message: 'This email is already used by another account',
        errors: { email: 'This email is already used by another account' },
      });
    }

    user.email = nextEmail;
    await user.save();
    return res.json({
      message: 'Email updated successfully',
      user: user.toSafeJSON(),
    });
  } catch (error) {
    console.error('Change email failed:', error.message);
    return res.status(500).json({ message: 'Could not update email' });
  }
});

router.put('/password', requireAuth, async (req, res) => {
  try {
    const { oldPassword, password, confirmPassword } = req.body || {}
    const errors = {}

    const user = await User.findById(req.auth.sub).select('+password')
    if (!user) return res.status(404).json({ message: 'User not found' })

    const hasPassword = Boolean(user.password)

    if (!password) errors.password = 'Password is required'
    if (!confirmPassword) errors.confirmPassword = 'Confirm password is required'

    if (!errors.password && !errors.confirmPassword) {
      const passwordError = validatePassword(password)
      if (passwordError) errors.password = passwordError

      if (password !== confirmPassword) {
        errors.confirmPassword = 'Passwords do not match'
      }
    }

    if (hasPassword) {
      if (!oldPassword) errors.oldPassword = 'Old password is required'
      if (!errors.oldPassword) {
        const match = await user.comparePassword(oldPassword)
        if (!match) errors.oldPassword = 'Incorrect old password'
      }
    }

    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Validation failed', errors })
    }

    // If user came from Google only, they won't have a local password yet.
    if (!hasPassword) {
      user.password = await User.hashPassword(password)
      addProvider(user, 'local')

      // If they're adding a password after Google login, treat email as verified.
      user.isEmailVerified = true
      user.emailVerificationToken = null
      user.emailVerificationExpires = null

      await user.save()
      return res.json({
        message: 'Password created successfully',
        user: user.toSafeJSON(),
      })
    }

    // User already has a local password -> change it.
    user.password = await User.hashPassword(password)
    await user.save()
    return res.json({
      message: 'Password updated successfully',
      user: user.toSafeJSON(),
    })
  } catch (error) {
    console.error('Change/create password failed:', error.message)
    return res.status(500).json({ message: 'Could not update password' })
  }
})

export default router;
