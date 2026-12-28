import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createPurchaseOrderId,
  fromPaisa,
  isKhaltiPaidStatus,
  isKhaltiPendingStatus,
  isKhaltiRefundedStatus,
  khaltiUnreachableError,
  looksLikeKhaltiSecretKey,
  normalizeCustomerInfo,
  toPaisa,
} from './khalti.js';

describe('Khalti helpers', () => {
  it('converts rupees to paisa and back', () => {
    assert.equal(toPaisa(100), 10000);
    assert.equal(toPaisa(15000), 1500000);
    assert.equal(toPaisa(10.5), 1050);
    assert.equal(toPaisa(0), 0);
    assert.equal(toPaisa(-5), 0);
    assert.equal(fromPaisa(1500000), 15000);
    assert.equal(fromPaisa(1050), 10.5);
  });

  it('treats only Completed as paid', () => {
    assert.equal(isKhaltiPaidStatus('Completed'), true);
    assert.equal(isKhaltiPaidStatus('completed'), true);
    assert.equal(isKhaltiPaidStatus('Pending'), false);
    assert.equal(isKhaltiPaidStatus('User canceled'), false);
    assert.equal(isKhaltiPaidStatus('Expired'), false);
    assert.equal(isKhaltiPaidStatus('Refunded'), false);
  });

  it('keeps Pending and Initiated open', () => {
    assert.equal(isKhaltiPendingStatus('Pending'), true);
    assert.equal(isKhaltiPendingStatus('Initiated'), true);
    assert.equal(isKhaltiPendingStatus('Completed'), false);
    assert.equal(isKhaltiPendingStatus('Expired'), false);
    assert.equal(isKhaltiRefundedStatus('Refunded'), true);
  });

  it('recognises Khalti secret key shape', () => {
    assert.equal(looksLikeKhaltiSecretKey('live_secret_key_abc123'), true);
    assert.equal(looksLikeKhaltiSecretKey('test_secret_key_abc123'), true);
    assert.equal(looksLikeKhaltiSecretKey('670fb06ab00f46de971bda701633b80e'), true);
    assert.equal(looksLikeKhaltiSecretKey('too-short'), false);
    assert.equal(looksLikeKhaltiSecretKey(''), false);
  });

  it('always sends a valid customer_info payload', () => {
    assert.deepEqual(
      normalizeCustomerInfo({
        name: 'Saskrit',
        email: 'a@b.com',
        phone: '9812345678',
      }),
      { name: 'Saskrit', email: 'a@b.com', phone: '9812345678' }
    );

    const fallback = normalizeCustomerInfo({});
    assert.equal(fallback.phone, '9800000001');
    assert.ok(fallback.name.length > 0);
    assert.ok(fallback.email.includes('@'));

    // Landlines and malformed numbers fall back rather than failing the request.
    assert.equal(normalizeCustomerInfo({ phone: '01-4444444' }).phone, '9800000001');
    assert.equal(normalizeCustomerInfo({ phone: '+977 9812345678' }).phone, '9812345678');

    // Whitespace-only values fall back cleanly.
    const blank = normalizeCustomerInfo({ name: '   ', email: '  ', phone: '' });
    assert.equal(blank.name, 'GhumDhim Traveller');
    assert.equal(blank.email, 'traveller@ghumdhim.com');
  });

  it('builds a readable unique purchase order id from the product name', () => {
    const withName = createPurchaseOrderId(
      '670fb06ab00f46de971bda70c18405cf',
      'Annapurna Base Camp Trek'
    );
    assert.match(withName, /^Annapurna-Base-Camp-Trek-c18405cf-[a-z0-9]+-[a-z0-9]+$/i);

    const fallback = createPurchaseOrderId('670fb06ab00f46de971bda70c18405cf');
    assert.match(fallback, /^GHUMDHIM-PAY-c18405cf-[a-z0-9]+-[a-z0-9]+$/i);
  });

  it('maps sandbox connection failures to a 503', () => {
    const err = khaltiUnreachableError(
      Object.assign(new Error('fetch failed'), {
        cause: { code: 'UND_ERR_CONNECT_TIMEOUT' },
      })
    );
    assert.equal(err.status, 503);
    assert.match(err.message, /Could not reach Khalti/);
  });
});
