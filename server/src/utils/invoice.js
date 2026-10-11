import Booking from '../models/Booking.js';

/**
 * Generate invoice numbers like GD-2026-000123
 */
export async function generateInvoiceNumber(date = new Date()) {
  const year = date.getFullYear();
  const prefix = `GD-${year}-`;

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

  return `${prefix}${String(seq).padStart(6, '0')}`;
}
