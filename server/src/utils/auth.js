import '../config/env.js';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import User from '../models/User.js';
import { isProviderRole } from './roles.js';

let googleClient;

function getGoogleClient() {
  if (!googleClient) {
    googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  }
  return googleClient;
}

export function signToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      tv: user.tokenVersion || 0,
    },
    process.env.JWT_SECRET || 'ghumdhim_dev_secret',
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
}

export function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Not authenticated' });
    }

    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET || 'ghumdhim_dev_secret'
    );
    req.auth = decoded;
    return next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

/** Load full user document onto req.user (must follow requireAuth). */
export async function loadUser(req, res, next) {
  try {
    const user = await User.findById(req.auth.sub).select('+password');
    if (!user) {
      return res.status(401).json({ message: 'User not found' });
    }
    const tokenVersion = user.tokenVersion || 0;
    if (
      req.auth.tv !== undefined &&
      Number(req.auth.tv) !== Number(tokenVersion)
    ) {
      return res.status(401).json({
        message: 'Session revoked. Please log in again.',
        code: 'SESSION_REVOKED',
      });
    }
    if (!user.isEmailVerified && user.role !== 'admin') {
      return res.status(403).json({
        message: 'Email not verified',
        code: 'EMAIL_NOT_VERIFIED',
        email: user.email,
      });
    }
    req.user = user;
    req.accountSuspended = user.verificationStatus === 'suspended';
    return next();
  } catch (error) {
    return res.status(500).json({ message: 'Could not load user' });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    const role = req.user?.role || req.auth?.role;
    if (!role || !roles.includes(role)) {
      return res.status(403).json({
        message: 'You do not have permission to access this resource.',
        code: 'FORBIDDEN_ROLE',
      });
    }
    return next();
  };
}

export function requireActiveAccount(req, res, next) {
  if (req.user?.verificationStatus === 'suspended') {
    return res.status(403).json({
      message: 'Your account is suspended. Contact support.',
      code: 'ACCOUNT_SUSPENDED',
      verificationStatus: 'suspended',
      verificationNotes: req.user.verificationNotes || '',
      suspensionReason: req.user.suspensionReason || '',
    });
  }
  return next();
}

export function blockWritesIfSuspended(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  return requireActiveAccount(req, res, next);
}

export function requireVerifiedProvider(req, res, next) {
  const user = req.user;
  if (!user || !isProviderRole(user.role)) {
    return res.status(403).json({
      message: 'Provider account required.',
      code: 'FORBIDDEN_ROLE',
    });
  }
  if (user.verificationStatus !== 'verified') {
    return res.status(403).json({
      message:
        'Your provider account must be verified by an administrator first.',
      code: 'PROVIDER_NOT_VERIFIED',
      verificationStatus: user.verificationStatus,
    });
  }
  return next();
}

export function optionalAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (token) {
      req.auth = jwt.verify(
        token,
        process.env.JWT_SECRET || 'ghumdhim_dev_secret'
      );
    }
  } catch {
    req.auth = null;
  }
  return next();
}

export async function verifyGoogleIdToken(credential) {
  const ticket = await getGoogleClient().verifyIdToken({
    idToken: credential,
    audience: process.env.GOOGLE_CLIENT_ID,
  });
  return ticket.getPayload();
}

export async function getGoogleUserFromAccessToken(accessToken) {
  const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!response.ok) {
    throw new Error('Failed to fetch Google user profile');
  }

  return response.json();
}
