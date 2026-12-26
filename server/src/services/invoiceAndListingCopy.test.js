import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInvoiceViewModel,
  money,
} from '../utils/invoiceViewModel.js';
import {
  canGenerateListingCopy,
  generateListingCopy,
  getListingCopyEntityConfig,
} from './ai/geminiListingCopy.js';

describe('invoice view model', () => {
  it('formats paid invoices with balance due', () => {
    const view = buildInvoiceViewModel({
      invoiceNumber: 'INV-100',
      paymentStatus: 'paid',
      status: 'confirmed',
      type: 'hotel',
      guests: 2,
      totalAmount: 10000,
      paidAmount: 10000,
      title: 'Lakeside Hotel',
      tourist: { name: 'Asha', email: 'a@example.com' },
      paidAt: '2026-08-01T10:00:00.000Z',
    });
    assert.equal(view.stateTone, 'paid');
    assert.equal(view.totalLabel, 'Amount paid');
    assert.equal(view.balanceDue, 0);
    assert.equal(view.serviceName, 'Hotel · Lakeside Hotel');
    assert.equal(view.paymentStatusLabel, 'Paid');
    assert.equal(money(1000), 'NPR 1,000');
  });

  it('formats refunded invoices', () => {
    const view = buildInvoiceViewModel({
      paymentStatus: 'refunded',
      refundStatus: 'completed',
      refundAmount: 5000,
      paidAmount: 5000,
      totalAmount: 5000,
      type: 'guide',
      travellers: 3,
      guide: { name: 'Ram Guide' },
    });
    assert.equal(view.stateTone, 'refunded');
    assert.equal(view.totalLabel, 'Amount refunded');
    assert.equal(view.party, '3 traveller(s)');
    assert.equal(view.serviceName, 'Tour Guide · Ram Guide');
  });
});

describe('listing copy generation', () => {
  it('restricts entity types by role', () => {
    assert.equal(canGenerateListingCopy('hotel', 'hotel'), true);
    assert.equal(canGenerateListingCopy('admin', 'hotel'), true);
    assert.equal(canGenerateListingCopy('admin', 'destination'), true);
    assert.equal(canGenerateListingCopy('guide', 'hotel'), false);
    assert.equal(canGenerateListingCopy('activity', 'package'), true);
    assert.ok(getListingCopyEntityConfig('package').fields.includes('itinerary'));
  });

  it('returns rule fallback copy for admin destinations without Gemini', async () => {
    const result = await generateListingCopy({
      entityType: 'destination',
      fields: ['description', 'tagline'],
      draft: { name: 'Pokhara', region: 'Gandaki', category: 'nature' },
      userRole: 'admin',
    });
    assert.equal(result.provider, 'rules');
    assert.match(result.copy.description, /Pokhara/);
    assert.ok(result.copy.tagline);
  });

  it('returns rule fallback copy without Gemini', async () => {
    const result = await generateListingCopy({
      entityType: 'activity',
      fields: ['description'],
      draft: { name: 'Paragliding', destination: 'Pokhara' },
      userRole: 'activity',
    });
    assert.equal(result.provider, 'rules');
    assert.match(result.copy.description, /Paragliding/);
    assert.match(result.copy.description, /Pokhara/);
  });

  it('drafts activity price, duration, and place from the name', async () => {
    const result = await generateListingCopy({
      entityType: 'activity',
      fields: [
        'price',
        'duration',
        'location',
        'destination',
        'description',
        'highlights',
        'includes',
        'excludes',
      ],
      draft: { name: 'Sunrise paragliding' },
      userRole: 'activity',
    });
    assert.equal(result.provider, 'rules');
    assert.equal(typeof result.copy.price, 'number');
    assert.ok(result.copy.price > 0);
    assert.ok(result.copy.duration);
    assert.match(result.copy.location, /Pokhara/);
    assert.equal(result.copy.highlights.length, 3);
    assert.equal(result.copy.includes.length, 3);
    assert.equal(result.copy.excludes.length, 3);
  });

  it('drafts an activity category from the name', async () => {
    const result = await generateListingCopy({
      entityType: 'activity',
      fields: ['category', 'destination'],
      draft: { name: 'Kathmandu Heritage Walk' },
      userRole: 'activity',
    });
    assert.equal(result.provider, 'rules');
    assert.equal(result.copy.category, 'Culture');
    assert.ok(result.copy.destination);
  });

  it('drafts package price, days, and destination from the name', async () => {
    const result = await generateListingCopy({
      entityType: 'package',
      fields: ['price', 'durationDays', 'durationLabel', 'destination', 'itinerary'],
      draft: { name: 'Annapurna Base Camp trek' },
      userRole: 'activity',
    });
    assert.equal(result.provider, 'rules');
    assert.equal(typeof result.copy.price, 'number');
    assert.ok(result.copy.price > 0);
    assert.ok(result.copy.durationDays >= 1);
    assert.ok(result.copy.durationLabel);
    assert.match(result.copy.destination, /Annapurna/);
    assert.ok(result.copy.itinerary.length);
  });

  it('rejects unauthorized roles', async () => {
    await assert.rejects(
      () =>
        generateListingCopy({
          entityType: 'hotel',
          fields: ['description'],
          draft: { name: 'Hotel' },
          userRole: 'tourist',
        }),
      /Not allowed/
    );
  });
});
