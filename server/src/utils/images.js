const IMAGE_URL_RE = /^https?:\/\/.+/i;
const UPLOAD_PATH_RE = /^\/uploads\/.+/i;
const DATA_URI_RE = /^data:image\/[a-zA-Z0-9.+-]+;base64,/i;

export function normalizeGooglePicture(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    if (parsed.hostname.includes('googleusercontent.com')) {
      parsed.searchParams.set('sz', '256');
      return parsed.toString();
    }
  } catch {
    return trimmed;
  }

  if (/=s\d+(-c)?$/.test(trimmed)) {
    return trimmed.replace(/=s\d+(-c)?$/, '=s256-c');
  }

  return trimmed;
}

export function normalizeAvatarValue(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';

  if (DATA_URI_RE.test(trimmed)) return trimmed;
  if (UPLOAD_PATH_RE.test(trimmed)) return trimmed;
  if (IMAGE_URL_RE.test(trimmed)) return trimmed;

  return null;
}

export function validateAvatar(value) {
  const normalized = normalizeAvatarValue(value);
  if (normalized === null) {
    return 'Enter a valid image URL, upload a file, or use a supported image link';
  }
  if (normalized.startsWith('data:image/') && normalized.length > 2_500_000) {
    return 'Uploaded image is too large. Try a smaller file or use a URL instead.';
  }
  return null;
}
