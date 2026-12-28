import { randomUUID } from 'crypto';

function env(name, fallback = '') {
  const value = process.env[name];
  return value == null || value === '' ? fallback : String(value).trim();
}

/** Khalti secret keys: prefixed (live_secret_key_…) or bare hex from newer dashboards. */
export function looksLikeKhaltiSecretKey(key) {
  const value = String(key || '').trim();
  if (!value) return false;
  if (/^(test|live)_secret_key_/i.test(value)) return true;
  return /^[a-f0-9]{32}$/i.test(value);
}

function khaltiAuthHint() {
  const mode = env('KHALTI_ENV', 'sandbox').toLowerCase();
  if (mode === 'production') {
    return 'Set KHALTI_SECRET_KEY to your Live secret key from admin.khalti.com in server/.env.';
  }
  return 'Set KHALTI_SECRET_KEY to your Live secret key from test-admin.khalti.com in server/.env (sandbox).';
}

function formatKhaltiError(data, status) {
  const detail =
    data?.detail ||
    data?.error_key ||
    Object.values(data || {})
      .flat()
      .join(', ');
  if (status === 401 && /invalid token/i.test(String(detail || ''))) {
    return `Invalid Khalti secret key. ${khaltiAuthHint()}`;
  }
  return detail || `Khalti request failed (${status})`;
}

/** Khalti rejects anything under Rs 10. */
export const KHALTI_MIN_RUPEES = 10;

export function getKhaltiConfig() {
  const mode = env('KHALTI_ENV', 'sandbox').toLowerCase();
  const sandbox = mode !== 'production';
  return {
    mode: sandbox ? 'sandbox' : 'production',
    secretKey: env('KHALTI_SECRET_KEY'),
    publicKey: env('KHALTI_PUBLIC_KEY'),
    baseUrl: env(
      'KHALTI_BASE_URL',
      sandbox ? 'https://dev.khalti.com/api/v2' : 'https://khalti.com/api/v2'
    ).replace(/\/$/, ''),
  };
}

/** Khalti works in paisa, our bookings are in rupees. */
export function toPaisa(rupees) {
  const amount = Number(rupees);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round(amount * 100);
}

export function fromPaisa(paisa) {
  const amount = Number(paisa);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  return Math.round(amount) / 100;
}

export function createPurchaseOrderId(bookingId, productName = '') {
  const slug = String(productName || '')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  const short = String(bookingId || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(-8);
  const stamp = Date.now().toString(36);
  const rand = randomUUID().split('-')[0].slice(0, 6);
  const prefix = slug || 'GHUMDHIM-PAY';
  return `${prefix}-${short || 'BOOKING'}-${stamp}-${rand}`;
}

/** Khalti validates customer_info, so fall back to well-formed test values. */
export function normalizeCustomerInfo(user = {}) {
  const digits = String(user?.phone || '').replace(/\D/g, '').slice(-10);
  const name = String(user?.name || '').trim() || 'GhumDhim Traveller';
  const email = String(user?.email || '').trim() || 'traveller@ghumdhim.com';
  return {
    name: name.slice(0, 60),
    email,
    phone: /^9\d{9}$/.test(digits) ? digits : '9800000001',
  };
}

function isKhaltiNetworkError(error) {
  const code = String(error?.cause?.code || error?.code || error?.name || '');
  return (
    error?.message === 'fetch failed' ||
    [
      'UND_ERR_CONNECT_TIMEOUT',
      'UND_ERR_CONNECT',
      'UND_ERR_HEADERS_TIMEOUT',
      'UND_ERR_BODY_TIMEOUT',
      'UND_ERR_SOCKET',
      'ENOTFOUND',
      'ECONNREFUSED',
      'ETIMEDOUT',
      'EAI_AGAIN',
      'TimeoutError',
      'AbortError',
    ].includes(code)
  );
}

export function khaltiUnreachableError(error) {
  const { mode, baseUrl } = getKhaltiConfig();
  let host = 'Khalti';
  try {
    host = new URL(baseUrl).host;
  } catch {
    // Keep the generic host label if the configured URL is invalid.
  }
  const err = new Error(
    mode === 'sandbox'
      ? `Could not reach Khalti sandbox (${host}). The sandbox servers are not accepting connections from this network. Try again later.`
      : `Could not reach Khalti (${host}). Check the network connection and try again.`
  );
  err.status = 503;
  err.cause = error;
  return err;
}

async function khaltiFetch(url, options) {
  try {
    return await fetch(url, options);
  } catch (error) {
    if (isKhaltiNetworkError(error)) throw khaltiUnreachableError(error);
    throw error;
  }
}

async function khaltiRequest(path, payload) {
  const { baseUrl, secretKey } = getKhaltiConfig();
  if (!secretKey) {
    throw new Error(`Khalti secret key is not configured. ${khaltiAuthHint()}`);
  }
  if (!looksLikeKhaltiSecretKey(secretKey)) {
    throw new Error(
      `KHALTI_SECRET_KEY does not look like a Khalti merchant secret key. ${khaltiAuthHint()}`
    );
  }

  const res = await khaltiFetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Key ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(formatKhaltiError(data, res.status));
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

/** Refund a completed Khalti transaction. Amount is optional for a full refund. */
export async function refundKhaltiPayment({
  transactionId,
  amount = null,
  mobile = '',
}) {
  if (!transactionId) throw new Error('Khalti transaction id is required');
  const { baseUrl, secretKey } = getKhaltiConfig();
  if (!secretKey) throw new Error('Khalti secret key is not configured');

  const domain = new URL(baseUrl).origin;
  const payload = {};
  if (amount != null) payload.amount = toPaisa(amount);
  const digits = String(mobile || '').replace(/\D/g, '').slice(-10);
  if (/^9\d{9}$/.test(digits)) payload.mobile = digits;

  const res = await khaltiFetch(
    `${domain}/api/merchant-transaction/${encodeURIComponent(transactionId)}/refund/`,
    {
      method: 'POST',
      headers: {
        Authorization: `Key ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(
      data?.detail ||
        Object.values(data || {}).flat().join(', ') ||
        `Khalti refund failed (${res.status})`
    );
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

/**
 * Create a Khalti ePayment session. Returns { pidx, payment_url, expires_at }.
 * Amount must be in paisa and is always derived from the stored booking.
 */
export async function initiateKhaltiPayment({
  amount,
  purchaseOrderId,
  purchaseOrderName,
  returnUrl,
  websiteUrl,
  customerInfo,
  productDetails,
}) {
  const paisa = toPaisa(amount);
  if (paisa < toPaisa(KHALTI_MIN_RUPEES)) {
    const err = new Error(`Khalti requires at least NPR ${KHALTI_MIN_RUPEES}`);
    err.status = 400;
    throw err;
  }

  const cleanName =
    String(purchaseOrderName || '').trim().slice(0, 120) || 'GhumDhim booking';
  const normalizedCustomer = normalizeCustomerInfo(customerInfo);
  const details =
    Array.isArray(productDetails) && productDetails.length
      ? productDetails
      : [
          {
            identity: String(purchaseOrderId).slice(0, 100),
            name: cleanName,
            total_price: paisa,
            quantity: 1,
            unit_price: paisa,
          },
        ];

  const data = await khaltiRequest('/epayment/initiate/', {
    return_url: returnUrl,
    website_url: websiteUrl,
    amount: paisa,
    purchase_order_id: purchaseOrderId,
    purchase_order_name: cleanName,
    customer_info: normalizedCustomer,
    product_details: details,
  });

  if (!data?.pidx || !data?.payment_url) {
    throw new Error('Khalti did not return a payment session');
  }
  return data;
}

/** Server-side truth for a payment. Never trust the return_url query alone. */
export async function lookupKhaltiPayment(pidx) {
  if (!pidx) throw new Error('pidx is required');
  return khaltiRequest('/epayment/lookup/', { pidx });
}

/** Khalti lookup statuses: Completed, Pending, Initiated, Refunded, Expired, User canceled. */
export function isKhaltiPaidStatus(status) {
  return String(status || '').toLowerCase() === 'completed';
}

export function isKhaltiPendingStatus(status) {
  return ['pending', 'initiated'].includes(String(status || '').toLowerCase());
}

export function isKhaltiRefundedStatus(status) {
  return String(status || '').toLowerCase() === 'refunded';
}
