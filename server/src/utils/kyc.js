import { normalizeAvatarValue } from './images.js';

export function kycDocLabel(role, docType) {
  if (role === 'hotel') return 'Hotel PAN';
  if (role === 'activity') return 'Activity PAN';
  if (docType === 'guide_card') return 'Guide card';
  return 'Guide PAN';
}

export function normalizeKycPhoto(value) {
  return normalizeAvatarValue(value) || '';
}

export function isKycComplete(user) {
  if (!user) return false;
  const citizenship = String(user.kycCitizenshipPhoto || '').trim();
  const business = String(user.kycBusinessPhoto || '').trim();
  if (!citizenship || !business) return false;
  return user.role === 'guide' || user.role === 'hotel' || user.role === 'activity';
}

export function hasSubmittedKyc(user) {
  return Boolean(user?.kycSubmittedAt) || isKycComplete(user);
}

export const KYC_SUBMITTED_MATCH = {
  $or: [
    { kycSubmittedAt: { $type: 'date' } },
    {
      kycCitizenshipPhoto: { $type: 'string', $gt: '' },
      kycBusinessPhoto: { $type: 'string', $gt: '' },
    },
  ],
};

export function isProviderKycReady(user) {
  return user?.verificationStatus === 'verified' && isKycComplete(user);
}

export function serializeKyc(user) {
  return {
    kycCitizenshipPhoto: user.kycCitizenshipPhoto || '',
    kycBusinessPhoto: user.kycBusinessPhoto || '',
    kycBusinessDocType: user.kycBusinessDocType || '',
    kycSubmittedAt: user.kycSubmittedAt || null,
    kycComplete: isKycComplete(user),
  };
}
