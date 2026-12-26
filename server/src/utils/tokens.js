import crypto from 'crypto';

export function createTokenPair() {
  const raw = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  return { raw, hash };
}

export function hashToken(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

export function getClientUrl() {
  const first = String(process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')[0]
    .trim();
  return first.replace(/\/$/, '') || 'http://localhost:5173';
}
