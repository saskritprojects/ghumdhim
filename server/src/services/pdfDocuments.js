import PDFDocument from 'pdfkit';
import { buildInvoiceViewModel } from '../utils/invoiceViewModel.js';

const COLORS = {
  brand: '#4caf50',
  purple: '#5e338d',
  ink: '#172033',
  muted: '#64748b',
  line: '#e2e8f0',
  soft: '#f8fafc',
  white: '#ffffff',
  paid: '#166534',
  paidBg: '#dcfce7',
  refund: '#9a3412',
  refundBg: '#ffedd5',
  unpaid: '#1e3a5f',
  unpaidBg: '#e0e7ff',
};

function money(value) {
  return `NPR ${Number(value || 0).toLocaleString('en-US')}`;
}

function date(value, withTime = false) {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleString('en-GB', {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' } : {}),
  });
}

function safeFilename(value, fallback) {
  const cleaned = String(value || '')
    .replace(/[^a-z0-9_-]+/gi, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

function beginPdf(res, filename, title) {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${safeFilename(filename, 'ghumdhim')}.pdf"`
  );
  const doc = new PDFDocument({ size: 'A4', margin: 42, info: { Title: title } });
  doc.pipe(res);
  return doc;
}

function roundedRect(doc, x, y, w, h, r = 10) {
  doc.roundedRect(x, y, w, h, r);
}

function stateColors(tone) {
  if (tone === 'refunded') {
    return { fg: COLORS.refund, bg: COLORS.refundBg };
  }
  if (tone === 'paid') {
    return { fg: COLORS.paid, bg: COLORS.paidBg };
  }
  return { fg: COLORS.unpaid, bg: COLORS.unpaidBg };
}

export function streamBookingInvoice(res, booking) {
  const view = buildInvoiceViewModel(booking);
  const number = view.invoiceNumber;
  const doc = beginPdf(res, `invoice-${number}`, `GhumDhim invoice ${number}`);

  const pageW = doc.page.width;
  const left = 42;
  const right = pageW - 42;
  const contentW = right - left;

  // Sheet background frame
  roundedRect(doc, left - 8, 34, contentW + 16, 760, 16);
  doc.fillAndStroke(COLORS.white, COLORS.line);

  // Purple top accent
  doc.rect(left - 8, 34, contentW + 16, 8).fill(COLORS.purple);

  // Header
  let y = 56;
  doc.fillColor(COLORS.purple).font('Helvetica-Bold').fontSize(22).text('GhumDhim', left, y);
  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(9)
    .text(view.brandTagline, left, y + 26);

  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(9)
    .text(view.documentTitle.toUpperCase(), left + contentW / 2, y, {
      width: contentW / 2,
      align: 'right',
    });
  doc
    .fillColor(COLORS.ink)
    .font('Helvetica-Bold')
    .fontSize(16)
    .text(number, left + contentW / 2, y + 14, {
      width: contentW / 2,
      align: 'right',
    });
  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(9)
    .text(view.issuedLabel, left + contentW / 2, y + 36, {
      width: contentW / 2,
      align: 'right',
    });

  y = 110;
  const tone = stateColors(view.stateTone);
  roundedRect(doc, left, y, contentW * 0.62, 58, 12);
  doc.fill(tone.bg);
  doc
    .fillColor(tone.fg)
    .font('Helvetica-Bold')
    .fontSize(12)
    .text(view.stateTitle, left + 14, y + 12, { width: contentW * 0.62 - 28 });
  doc
    .fillColor(tone.fg)
    .font('Helvetica')
    .fontSize(9)
    .text(view.stateDetail, left + 14, y + 30, {
      width: contentW * 0.62 - 28,
    });

  roundedRect(doc, left + contentW * 0.65, y, contentW * 0.35, 58, 12);
  doc.fill(COLORS.soft);
  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(9)
    .text(view.totalLabel, left + contentW * 0.65 + 12, y + 12);
  doc
    .fillColor(COLORS.ink)
    .font('Helvetica-Bold')
    .fontSize(16)
    .text(money(view.totalValue), left + contentW * 0.65 + 12, y + 28);

  y = 188;
  doc.fillColor(COLORS.muted).font('Helvetica').fontSize(9).text('BILLED TO', left, y);
  doc
    .fillColor(COLORS.ink)
    .font('Helvetica-Bold')
    .fontSize(12)
    .text(view.touristName, left, y + 14);
  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(9)
    .text(view.touristEmail, left, y + 30);
  if (view.touristPhone) {
    doc.text(view.touristPhone, left, y + 42);
  }

  const rightCol = left + contentW / 2 + 8;
  doc.fillColor(COLORS.muted).font('Helvetica').fontSize(9).text('BOOKING DETAILS', rightCol, y);
  doc
    .fillColor(COLORS.ink)
    .font('Helvetica-Bold')
    .fontSize(12)
    .text(view.serviceName, rightCol, y + 14, { width: contentW / 2 - 8 });
  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(9)
    .text(view.dates, rightCol, y + 32);
  doc.text(`${view.typeLabel} · ${view.party}`, rightCol, y + 44);

  y = 260;
  doc.rect(left, y, contentW, 24).fill(COLORS.soft);
  doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(9);
  doc.text('DESCRIPTION', left + 10, y + 7);
  doc.text('QTY', left + contentW - 150, y + 7, { width: 40, align: 'right' });
  doc.text('AMOUNT', left + contentW - 100, y + 7, { width: 90, align: 'right' });

  y += 30;
  doc
    .fillColor(COLORS.ink)
    .font('Helvetica-Bold')
    .fontSize(11)
    .text(view.serviceName, left + 10, y, { width: contentW - 180 });
  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(9)
    .text(view.dates, left + 10, y + 16);
  if (view.offerLine) {
    doc.text(view.offerLine, left + 10, y + 28, { width: contentW - 180 });
  }
  doc
    .fillColor(COLORS.ink)
    .font('Helvetica')
    .fontSize(10)
    .text('1', left + contentW - 150, y, { width: 40, align: 'right' });
  doc
    .font('Helvetica-Bold')
    .text(money(view.totalAmount), left + contentW - 100, y, {
      width: 90,
      align: 'right',
    });

  y = view.offerLine ? 350 : 330;
  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(9)
    .text('BOOKING STATUS', left, y);
  doc
    .fillColor(COLORS.ink)
    .font('Helvetica-Bold')
    .fontSize(11)
    .text(view.statusLabel, left, y + 14);

  const summaryX = left + contentW * 0.48;
  const rows = [
    ['Subtotal', money(view.totalAmount)],
    ['Fees & taxes', 'Included'],
    ['Total', money(view.totalAmount)],
  ];
  if (view.settled) {
    rows.push(['Paid via Khalti', money(view.chargedAmount)]);
  }
  if (view.refunded || view.refundPending) {
    rows.push([
      view.refundPending ? 'Refund in progress' : 'Refunded',
      `-${money(view.refundAmount)}`,
    ]);
  }
  if (view.settled) {
    rows.push(['Balance due', money(view.balanceDue)]);
  }

  let rowY = y;
  for (const [label, value] of rows) {
    const isStrong = label === 'Total' || label === 'Balance due';
    doc
      .fillColor(COLORS.muted)
      .font(isStrong ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(10)
      .text(label, summaryX, rowY, { width: 120 });
    doc
      .fillColor(COLORS.ink)
      .font(isStrong ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(10)
      .text(value, summaryX + 120, rowY, { width: contentW * 0.52 - 130, align: 'right' });
    rowY += 18;
  }

  y = Math.max(rowY, y + 40) + 36;
  doc
    .moveTo(left, y)
    .lineTo(right, y)
    .strokeColor(COLORS.line)
    .lineWidth(1)
    .stroke();
  doc
    .fillColor(COLORS.ink)
    .font('Helvetica-Bold')
    .fontSize(11)
    .text(view.footerThankYou, left, y + 14);
  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(8)
    .text(view.footerNote, left, y + 32, { width: contentW });

  // Brand footer strip
  doc.rect(left - 8, 780, contentW + 16, 6).fill(COLORS.brand);

  doc.end();
}

export function streamTripSummary(res, trip) {
  const doc = beginPdf(
    res,
    `trip-${trip.title || trip._id}`,
    `GhumDhim trip summary: ${trip.title}`
  );
  doc.fillColor(COLORS.brand).fontSize(22).font('Helvetica-Bold').text('GhumDhim');
  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(9)
    .text('Plan. Explore. Experience Nepal.');
  doc.moveDown(1.2);
  doc.fillColor(COLORS.ink).fontSize(18).font('Helvetica-Bold').text(trip.title || 'Trip Summary');
  doc
    .fillColor(COLORS.muted)
    .fontSize(10)
    .font('Helvetica')
    .text(
      `${trip.days?.length || 0} days · ${trip.travellersCount || trip.prefs?.travellers || 1} traveller(s)`
    );

  const section = (title) => {
    doc.moveDown(0.8);
    doc.fillColor(COLORS.muted).fontSize(9).text(title.toUpperCase(), {
      characterSpacing: 1,
    });
    doc.moveDown(0.35);
  };
  const row = (label, value) => {
    const y = doc.y;
    doc.fillColor(COLORS.muted).fontSize(9).text(label, 50, y, { width: 130 });
    doc.fillColor(COLORS.ink).fontSize(10).text(String(value ?? '-'), 180, y, {
      width: 365,
    });
    doc.moveDown(0.65);
  };

  section('Overview');
  row('Status', trip.status);
  row('Starting point', trip.prefs?.startingLocation || '-');
  row('Travel month', trip.prefs?.month || '-');
  row('Travel style', trip.prefs?.travelStyle || '-');
  row('Estimated total', money(trip.estimatedCosts?.total));

  for (const [index, day] of (trip.days || []).entries()) {
    if (doc.y > 680) doc.addPage();
    section(`Day ${day.dayNumber || index + 1}`);
    doc
      .fillColor(COLORS.ink)
      .fontSize(12)
      .text(day.destinationName || day.destination?.name || 'Planned day');
    if (day.date) {
      doc.fillColor(COLORS.muted).fontSize(9).text(date(day.date));
    }
    for (const item of day.items || []) {
      const time = [item.startTime, item.endTime].filter(Boolean).join('-');
      const detail = [time, item.location, item.cost ? money(item.cost) : '']
        .filter(Boolean)
        .join(' · ');
      doc.moveDown(0.35);
      doc.fillColor(COLORS.ink).fontSize(10).text(`• ${item.title}`);
      if (detail) doc.fillColor(COLORS.muted).fontSize(8).text(detail, { indent: 10 });
    }
    if (day.notes) {
      doc.moveDown(0.35).fillColor('#475569').fontSize(9).text(day.notes);
    }
  }

  if (trip.packingChecklist?.length) {
    if (doc.y > 620) doc.addPage();
    section('Packing checklist');
    doc
      .fillColor(COLORS.ink)
      .fontSize(9)
      .text(
        trip.packingChecklist
          .map((entry) => `${entry.checked ? '[x]' : '[ ]'} ${entry.item}`)
          .join('\n')
      );
  }
  doc.end();
}
