import Booking from '../models/Booking.js';
import Notification from '../models/Notification.js';

export const INVOICE_ID_PREFIX = 'GHUMDHIM-INVOICE';

export function formatInvoiceId(year, sequence) {
  return `${INVOICE_ID_PREFIX}-${year}-${String(sequence).padStart(6, '0')}`;
}

/**
 * Generate invoice numbers like GHUMDHIM-INVOICE-2026-000123
 */
export async function generateInvoiceNumber(date = new Date()) {
  const year = date.getFullYear();
  const prefix = `${INVOICE_ID_PREFIX}-${year}-`;

  const latest = await Booking.findOne({
    invoiceNumber: { $regex: `^${prefix}` },
  })
    .sort({ invoiceNumber: -1 })
    .select('invoiceNumber')
    .lean();

  let seq = 1;
  if (latest?.invoiceNumber) {
    const part = latest.invoiceNumber.split('-').pop();
    const n = Number(part);
    if (Number.isFinite(n)) seq = n + 1;
  }

  let invoiceNumber = formatInvoiceId(year, seq);
  while (await Booking.exists({ invoiceNumber })) {
    seq += 1;
    invoiceNumber = formatInvoiceId(year, seq);
  }
  return invoiceNumber;
}

export async function migrateLegacyInvoiceNumbers() {
  const legacy = await Booking.find({
    invoiceNumber: { $regex: /^GD-\d{4}-\d+$/i },
  }).select('_id invoiceNumber');

  let updated = 0;
  for (const booking of legacy) {
    const oldNumber = String(booking.invoiceNumber || '').toUpperCase();
    const match = oldNumber.match(/^GD-(\d{4})-(\d+)$/i);
    if (!match) continue;
    const year = match[1];
    let sequence = Number(match[2]);
    if (!Number.isFinite(sequence) || sequence < 1) sequence = 1;
    let invoiceNumber = formatInvoiceId(year, sequence);
    while (
      await Booking.exists({
        invoiceNumber,
        _id: { $ne: booking._id },
      })
    ) {
      sequence += 1;
      invoiceNumber = formatInvoiceId(year, sequence);
    }

    booking.legacyInvoiceNumber = oldNumber;
    booking.invoiceNumber = invoiceNumber;
    await booking.save();

    const escaped = oldNumber.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const notes = await Notification.find({
      $or: [
        { title: new RegExp(escaped, 'i') },
        { message: new RegExp(escaped, 'i') },
      ],
    }).select('_id title message');
    for (const note of notes) {
      note.title = String(note.title || '').replace(
        new RegExp(escaped, 'ig'),
        invoiceNumber
      );
      note.message = String(note.message || '').replace(
        new RegExp(escaped, 'ig'),
        invoiceNumber
      );
      await note.save();
    }
    updated += 1;
  }
  return updated;
}
