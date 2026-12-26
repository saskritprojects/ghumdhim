import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import { buildInvoiceViewModel } from '../utils/invoiceViewModel.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HERO_CANDIDATES = [
  path.resolve(__dirname, '../../../client/src/assets/heroimage.png'),
  path.resolve(__dirname, '../../../client/src/assets/heroes/hero-plan.png'),
];
const LOGO_PATH = path.resolve(
  __dirname,
  '../../../client/src/assets/ghumdhimlogo.png'
);
const WORDMARK_PATH = path.resolve(
  __dirname,
  '../../../client/src/assets/ghumdhim-wordmark-clear.png'
);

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

function textHeight(doc, text, width) {
  return doc.heightOfString(String(text || ''), { width });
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

const INVOICE_PURPLE = '#3d2466';
const INVOICE_SOFT = '#efe8f7';
const INVOICE_ROW = '#eceaf1';
const INVOICE_LINE = '#d9d0e6';
const INVOICE_INK = '#24183a';
const INVOICE_MUTED = '#5c5470';

function measureDetailCard(doc, w, rows) {
  doc.font('Helvetica').fontSize(8);
  let bodyH = 16;
  for (const [, value] of rows) {
    bodyH += Math.max(15, textHeight(doc, String(value || '—'), w - 96) + 4);
  }
  return 22 + Math.max(78, bodyH);
}

function drawDetailCard(doc, x, y, w, title, rows, minHeight = 0, valueColors = {}) {
  const height = Math.max(minHeight, measureDetailCard(doc, w, rows));
  doc.rect(x, y, w, 22).fill(INVOICE_PURPLE);
  doc
    .fillColor('#ffffff')
    .font('Helvetica-Bold')
    .fontSize(10)
    .text(title, x + 10, y + 6, { width: w - 20 });
  doc
    .rect(x, y + 22, w, height - 22)
    .strokeColor(INVOICE_LINE)
    .lineWidth(1)
    .stroke();
  let rowY = y + 32;
  for (const [label, value] of rows) {
    const text = String(value || '—');
    doc
      .fillColor(INVOICE_INK)
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(`${label}  :`, x + 10, rowY, { width: 78 });
    doc
      .fillColor(valueColors[label] || INVOICE_INK)
      .font(valueColors[label] ? 'Helvetica-Bold' : 'Helvetica')
      .fontSize(8)
      .text(text, x + 88, rowY, { width: w - 98 });
    rowY += Math.max(15, textHeight(doc, text, w - 98) + 4);
  }
  return height;
}

export function streamBookingInvoice(res, booking) {
  const view = buildInvoiceViewModel(booking);
  const number = view.invoiceNumber;
  const doc = beginPdf(
    res,
    `invoice-${number}`,
    `GhumDhim invoice ${view.serviceName} ${number}`
  );

  const pageW = doc.page.width;
  const left = 40;
  const right = pageW - 40;
  const contentW = right - left;

  doc.rect(0, 0, pageW, 8).fill(INVOICE_PURPLE);

  let y = 28;
  doc
    .fillColor(INVOICE_PURPLE)
    .font('Times-Bold')
    .fontSize(32)
    .text('INVOICE', left, y);
  doc
    .fillColor(INVOICE_INK)
    .font('Helvetica-Bold')
    .fontSize(12)
    .text(view.invoiceKindTitle, left, y + 36);

  const metaW = 210;
  const metaX = right - metaW;
  roundedRect(doc, metaX, y, metaW, 50, 6);
  doc.fill(INVOICE_SOFT);
  doc
    .fillColor(INVOICE_INK)
    .font('Helvetica-Bold')
    .fontSize(9)
    .text('Invoice No.:', metaX + 12, y + 12, { width: 78 });
  doc.font('Helvetica').text(number, metaX + 92, y + 12, { width: 106 });
  doc
    .font('Helvetica-Bold')
    .text('Issue Date:', metaX + 12, y + 28, { width: 78 });
  doc.font('Helvetica').text(view.issuedLabel, metaX + 92, y + 28, { width: 106 });

  y = 92;
  doc
    .moveTo(left, y)
    .lineTo(right, y)
    .strokeColor(INVOICE_PURPLE)
    .lineWidth(2)
    .stroke();

  y = 108;
  const cardW = (contentW - 14) / 2;
  const cardsH = Math.max(
    measureDetailCard(doc, cardW, view.guestRows),
    measureDetailCard(doc, cardW, view.bookingRows)
  );
  drawDetailCard(doc, left, y, cardW, 'Guest Details', view.guestRows, cardsH);
  drawDetailCard(
    doc,
    left + cardW + 14,
    y,
    cardW,
    'Booking Details',
    view.bookingRows,
    cardsH
  );
  y += cardsH + 18;

  const cols = [36, contentW - 36 - 42 - 92 - 92, 42, 92, 92];
  const headers = ['S.N.', 'Description', 'Qty', 'Unit Price (NPR)', 'Amount (NPR)'];
  doc.rect(left, y, contentW, 24).fill(INVOICE_PURPLE);
  let colX = left;
  headers.forEach((header, index) => {
    doc
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .fontSize(8)
      .text(header, colX + 4, y + 8, {
        width: cols[index] - 8,
        align: index === 1 ? 'left' : 'center',
      });
    colX += cols[index];
  });

  y += 24;
  doc.font('Helvetica').fontSize(9);
  const descH = textHeight(doc, view.lineDescription, cols[1] - 10);
  const rowH = Math.max(36, descH + 16);
  doc.rect(left, y, contentW, rowH).strokeColor(INVOICE_LINE).lineWidth(1).stroke();
  colX = left;
  const cells = [
    '1',
    view.lineDescription,
    String(view.lineQty),
    view.unitPriceLabel,
    view.amountLabel,
  ];
  cells.forEach((cell, index) => {
    doc
      .fillColor(INVOICE_INK)
      .font('Helvetica')
      .fontSize(9)
      .text(cell, colX + 4, y + 10, {
        width: cols[index] - 8,
        align: index === 1 ? 'left' : 'center',
      });
    if (index < cells.length - 1) {
      doc
        .moveTo(colX + cols[index], y)
        .lineTo(colX + cols[index], y + rowH)
        .strokeColor(INVOICE_LINE)
        .stroke();
    }
    colX += cols[index];
  });

  y += rowH;
  const totalsW = 220;
  const totalsX = right - totalsW;
  const totals = [
    ['Subtotal', money(view.totalAmount), false],
    ['Fees & Taxes', 'Included', false],
    ['Total', money(view.totalAmount), true],
  ];
  for (const [label, value, strong] of totals) {
    doc.rect(totalsX, y, totalsW, 22).fill(strong ? INVOICE_PURPLE : INVOICE_ROW);
    doc
      .fillColor(strong ? '#ffffff' : INVOICE_INK)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(label, totalsX + 10, y + 6, { width: 100 });
    doc.text(value, totalsX + 100, y + 6, { width: 108, align: 'right' });
    y += 22;
  }

  y += 18;
  const payH = drawDetailCard(
    doc,
    left,
    y,
    cardW,
    'Payment Information',
    [
      ['Payment Status', view.paymentStatusLabel],
      ['Payment Method', view.paymentMethodLabel],
      ['Payment Date', view.paymentDateLabel],
    ],
    0,
    {
      'Payment Status':
        view.paymentStatusTone === 'paid'
          ? '#15803d'
          : view.paymentStatusTone === 'refunded'
            ? '#1d4ed8'
            : '#b45309',
    }
  );

  const thanksX = left + cardW + 14;
  doc
    .fillColor(INVOICE_PURPLE)
    .font('Times-BoldItalic')
    .fontSize(14)
    .text(view.thankYouTitle, thanksX, y + 8, { width: cardW, align: 'center' });
  doc
    .fillColor(INVOICE_MUTED)
    .font('Helvetica')
    .fontSize(9)
    .text(view.thankYouNote, thanksX, y + 28, { width: cardW, align: 'center' });
  doc
    .moveTo(thanksX + cardW / 2 - 50, y + 48)
    .lineTo(thanksX + cardW / 2 + 50, y + 48)
    .strokeColor(INVOICE_PURPLE)
    .lineWidth(1.5)
    .stroke();
  doc
    .fillColor(INVOICE_MUTED)
    .font('Helvetica')
    .fontSize(8)
    .text('For any queries, contact our support team.', thanksX, y + 56, {
      width: cardW,
      align: 'center',
    });
  doc
    .fillColor(INVOICE_INK)
    .font('Helvetica')
    .fontSize(9)
    .text(`${view.supportPhone}    ${view.supportEmail}`, thanksX, y + 72, {
      width: cardW,
      align: 'center',
    });

  y += Math.max(payH, 96) + 20;
  doc
    .fillColor(INVOICE_PURPLE)
    .font('Helvetica-Bold')
    .fontSize(11)
    .text('Terms & Conditions:', left, y);
  y += 16;
  view.terms.forEach((term, index) => {
    doc
      .fillColor(INVOICE_INK)
      .font('Helvetica')
      .fontSize(9)
      .text(`${index + 1}. ${term}`, left, y, { width: contentW });
    y += 14;
  });
  doc
    .fillColor(INVOICE_MUTED)
    .font('Helvetica')
    .fontSize(8)
    .text(view.footerNote, left, y + 8, { width: contentW });

  doc.end();
}

const PDF_GREEN = '#1f4d34';
const PDF_GREEN_SOFT = '#e8f0ea';
const PDF_INK = '#1c1c1c';
const PDF_MUTED = '#6b7280';
const PDF_LINE = '#e4e7e4';
const PDF_CARD = '#f6f7f5';
const PDF_PAGE_W = 595.28;
const PDF_PAGE_H = 841.89;
const PDF_LEFT = 28;
const PDF_RIGHT = 567;

function titleCase(value) {
  const text = String(value || '').trim();
  if (!text) return '-';
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function tripTotal(trip) {
  const fromDays = (trip.days || []).reduce((sum, day) => {
    const items = (day.items || []).reduce(
      (inner, item) => inner + (Number(item.cost) || 0),
      0
    );
    return sum + (items || Number(day.dayBudget) || 0);
  }, 0);
  return fromDays || Number(trip.estimatedCosts?.total) || 0;
}

function formatDayDate(value) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return {
    day: parsed.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    weekday: parsed.toLocaleDateString('en-GB', { weekday: 'short' }),
  };
}

function packingItems(trip) {
  return (trip.packingChecklist || [])
    .map((entry) =>
      typeof entry === 'string'
        ? { item: entry, checked: false }
        : { item: entry?.item || '', checked: !!entry?.checked }
    )
    .filter((entry) => entry.item);
}

function tripNotes(trip) {
  const parts = [
    String(trip.groupNotes || '').trim(),
    ...(trip.days || []).map((day) => String(day.notes || '').trim()),
  ].filter(Boolean);
  return parts.join('\n');
}

function itemKind(item) {
  const type = String(item?.type || '').toLowerCase();
  const title = String(item?.title || '').toLowerCase();
  if (type === 'meal' || type === 'food' || title.includes('dining')) return 'meal';
  if (type === 'hotel' || title.startsWith('check-in')) return 'hotel';
  if (type === 'transport' || type === 'travel' || title.startsWith('travel')) {
    return 'travel';
  }
  if (title.startsWith('evening') || title.startsWith('afternoon')) return 'check';
  return 'place';
}

function splitDayItems(items = []) {
  const left = [];
  const right = [];
  for (const item of items) {
    const kind = itemKind(item);
    const title = String(item.title || '').toLowerCase();
    if (kind === 'meal' || title.startsWith('evening')) right.push(item);
    else left.push(item);
  }
  if (!right.length && left.length > 2) {
    const mid = Math.ceil(left.length / 2);
    return { left: left.slice(0, mid), right: left.slice(mid) };
  }
  if (!left.length && right.length) return { left: right, right: [] };
  return { left, right };
}

function itemDetail(item) {
  const time = [item.startTime, item.endTime].filter(Boolean).join('–');
  const bits = [];
  if (time) bits.push(`(${time})`);
  if (item.location) bits.push(item.location);
  return bits.join(' – ');
}

function drawBrand(doc, x, y, logoSize = 36) {
  try {
    if (fs.existsSync(LOGO_PATH)) {
      doc.image(LOGO_PATH, x, y, { width: logoSize, height: logoSize });
    }
    if (fs.existsSync(WORDMARK_PATH)) {
      const markH = logoSize * 0.52;
      doc.image(WORDMARK_PATH, x + logoSize + 6, y + (logoSize - markH) / 2, {
        height: markH,
      });
    }
  } catch {
    /* keep the rest of the PDF even if a brand asset is missing */
  }
}

function tripHeading(trip) {
  return String(trip?.title || '').trim() || 'Trip Itinerary';
}

function drawIcon(doc, kind, x, y) {
  doc.save();
  doc.strokeColor(PDF_GREEN).fillColor(PDF_GREEN).lineWidth(1);
  if (kind === 'meal') {
    doc.moveTo(x + 2, y + 1).lineTo(x + 2, y + 9).stroke();
    doc.moveTo(x + 4.2, y + 1).lineTo(x + 4.2, y + 9).stroke();
    doc.moveTo(x + 6.4, y + 1).lineTo(x + 6.4, y + 5).stroke();
    doc.moveTo(x + 2, y + 5).lineTo(x + 6.4, y + 5).stroke();
    doc.moveTo(x + 9, y + 1).lineTo(x + 9, y + 9).stroke();
  } else if (kind === 'hotel' || kind === 'check') {
    doc.moveTo(x + 1.5, y + 5).lineTo(x + 4, y + 8).lineTo(x + 9.5, y + 2).stroke();
  } else if (kind === 'travel') {
    doc.circle(x + 5, y + 3.2, 2.6).fill();
    doc
      .moveTo(x + 5, y + 10)
      .lineTo(x + 2, y + 5)
      .lineTo(x + 8, y + 5)
      .closePath()
      .fill();
  } else {
    doc.circle(x + 5, y + 3.2, 2.6).fill();
    doc
      .moveTo(x + 5, y + 10)
      .lineTo(x + 2, y + 5)
      .lineTo(x + 8, y + 5)
      .closePath()
      .fill();
  }
  doc.restore();
}

function drawHero(doc) {
  const heroPath = HERO_CANDIDATES.find((file) => fs.existsSync(file));
  if (!heroPath) return;
  const heroX = 292;
  const heroW = PDF_PAGE_W - heroX;
  const heroH = 122;
  try {
    doc.save();
    doc.rect(heroX, 0, heroW, heroH).clip();
    doc.image(heroPath, heroX - 30, -8, {
      cover: [heroW + 50, heroH + 16],
      align: 'center',
      valign: 'center',
    });
    doc.restore();
  } catch {
    doc.restore();
  }
}

function drawFooter(doc) {
  const y = PDF_PAGE_H - 28;
  doc
    .strokeColor(PDF_LINE)
    .lineWidth(0.8)
    .moveTo(PDF_LEFT, y - 8)
    .lineTo(PDF_RIGHT, y - 8)
    .stroke();
  drawBrand(doc, PDF_LEFT, y - 10, 18);
}

function drawHeader(doc, trip) {
  drawHero(doc);
  drawBrand(doc, PDF_LEFT, 22, 38);
  const heading = tripHeading(trip);
  doc
    .fillColor(PDF_INK)
    .font('Helvetica-Bold')
    .fontSize(heading.length > 26 ? 16 : 20)
    .text(heading, PDF_LEFT, 66, {
      width: 250,
      height: 24,
      ellipsis: true,
      lineBreak: false,
    });

  const days = trip.days?.length || 0;
  const travellers = trip.travellersCount || trip.prefs?.travellers || 1;
  doc.save();
  doc.strokeColor(PDF_GREEN).lineWidth(1);
  doc.roundedRect(PDF_LEFT, 94, 9, 9, 1.5).stroke();
  doc.restore();
  doc
    .fillColor(PDF_INK)
    .font('Helvetica')
    .fontSize(9)
    .text(`${days} Days   •   ${travellers} Traveller(s)`, PDF_LEFT + 14, 93, {
      lineBreak: false,
    });
}

function drawStatGlyph(doc, kind, cx, cy) {
  doc.save();
  doc.strokeColor('#ffffff').fillColor('#ffffff').lineWidth(1);
  if (kind === 'status') {
    doc.circle(cx, cy, 3.2).stroke();
    doc.circle(cx, cy, 1.1).fill();
  } else if (kind === 'month') {
    doc.roundedRect(cx - 4.5, cy - 3.5, 9, 8, 1).stroke();
    doc.moveTo(cx - 4.5, cy - 1).lineTo(cx + 4.5, cy - 1).stroke();
  } else if (kind === 'style') {
    doc
      .moveTo(cx - 4, cy + 2)
      .lineTo(cx + 4.5, cy - 2.5)
      .lineTo(cx + 1, cy + 3.5)
      .closePath()
      .fill();
  } else {
    doc.circle(cx, cy - 1, 3.4).stroke();
    doc.roundedRect(cx - 4.5, cy + 2.2, 9, 3.2, 1).stroke();
  }
  doc.restore();
}

function drawStatCard(doc, x, y, w, label, value, icon) {
  doc.save();
  doc.roundedRect(x, y, w, 46, 8).fill(PDF_CARD);
  doc.restore();
  doc.save();
  doc.circle(x + 16, y + 23, 9).fill(PDF_GREEN);
  doc.restore();
  drawStatGlyph(doc, icon, x + 16, y + 23);
  doc
    .fillColor(PDF_MUTED)
    .font('Helvetica')
    .fontSize(7.5)
    .text(label, x + 30, y + 10, { lineBreak: false });
  doc
    .fillColor(PDF_INK)
    .font('Helvetica-Bold')
    .fontSize(10)
    .text(String(value), x + 30, y + 23, { lineBreak: false });
}

function drawStats(doc, trip, y) {
  const gap = 8;
  const w = (PDF_RIGHT - PDF_LEFT - gap * 3) / 4;
  const cards = [
    ['Status', titleCase(trip.status || 'draft'), 'status'],
    ['Travel Month', trip.prefs?.month || '-', 'month'],
    ['Travel Style', titleCase(trip.prefs?.travelStyle), 'style'],
    ['Estimated Total', money(tripTotal(trip)), 'cost'],
  ];
  cards.forEach((card, index) => {
    drawStatCard(doc, PDF_LEFT + index * (w + gap), y, w, card[0], card[1], card[2]);
  });
}

function measureDay(doc, day) {
  const { left, right } = splitDayItems(day.items || []);
  const rows = Math.max(left.length, right.length, 1);
  return 22 + rows * 22 + 8;
}

function drawStop(doc, item, x, y, w) {
  drawIcon(doc, itemKind(item), x, y + 1);
  doc
    .fillColor(PDF_INK)
    .font('Helvetica')
    .fontSize(8)
    .text(item.title || 'Stop', x + 14, y, {
      width: w - 16,
      lineBreak: false,
      ellipsis: true,
    });
  const detail = itemDetail(item);
  if (detail) {
    doc
      .fillColor(PDF_MUTED)
      .font('Helvetica')
      .fontSize(7)
      .text(detail, x + 14, y + 10, {
        width: w - 16,
        lineBreak: false,
        ellipsis: true,
      });
  }
}

function drawDay(doc, day, index, y) {
  const dayNumber = day.dayNumber || index + 1;
  const dest =
    day.destinationName || day.destination?.name || 'Planned day';
  const dateBits = formatDayDate(day.date);
  const { left, right } = splitDayItems(day.items || []);
  const height = measureDay(doc, day);

  doc.save();
  doc.roundedRect(PDF_LEFT, y, 62, 16, 8).fill(PDF_GREEN);
  doc.restore();
  doc
    .fillColor('#ffffff')
    .font('Helvetica-Bold')
    .fontSize(8)
    .text(`DAY ${dayNumber}`, PDF_LEFT, y + 4, {
      width: 62,
      align: 'center',
      lineBreak: false,
    });
  if (dateBits) {
    doc
      .fillColor(PDF_INK)
      .font('Helvetica')
      .fontSize(7.5)
      .text(dateBits.day, PDF_LEFT, y + 22, { width: 70, lineBreak: false });
    doc
      .fillColor(PDF_MUTED)
      .fontSize(7.5)
      .text(`(${dateBits.weekday})`, PDF_LEFT, y + 33, {
        width: 70,
        lineBreak: false,
      });
  }

  const lineX = 112;
  doc
    .strokeColor(PDF_GREEN)
    .lineWidth(1.2)
    .moveTo(lineX, y)
    .lineTo(lineX, y + height - 6)
    .stroke();
  doc.circle(lineX, y + 8, 3.2).fill(PDF_GREEN);

  const contentX = 126;
  doc
    .fillColor(PDF_INK)
    .font('Helvetica-Bold')
    .fontSize(12)
    .text(dest, contentX, y, { width: 400, lineBreak: false });

  const colW = 208;
  left.forEach((item, i) => {
    drawStop(doc, item, contentX, y + 16 + i * 22, colW);
  });
  right.forEach((item, i) => {
    drawStop(doc, item, contentX + colW + 12, y + 16 + i * 22, colW);
  });

  doc
    .strokeColor(PDF_LINE)
    .lineWidth(0.6)
    .moveTo(contentX, y + height - 4)
    .lineTo(PDF_RIGHT, y + height - 4)
    .stroke();

  return height;
}

function drawBottomPanels(doc, trip, y) {
  const gap = 10;
  const packW = 168;
  const notesW = 176;
  const sumW = PDF_RIGHT - PDF_LEFT - packW - notesW - gap * 2;
  const h = 148;

  doc.save();
  doc.roundedRect(PDF_LEFT, y, packW, h, 10).fill(PDF_CARD);
  doc.roundedRect(PDF_LEFT + packW + gap, y, notesW, h, 10).fill('#ffffff');
  doc
    .roundedRect(PDF_LEFT + packW + gap, y, notesW, h, 10)
    .strokeColor(PDF_LINE)
    .stroke();
  doc
    .roundedRect(PDF_LEFT + packW + notesW + gap * 2, y, sumW, h, 10)
    .fill(PDF_CARD);
  doc.restore();

  doc
    .fillColor(PDF_GREEN)
    .font('Helvetica-Bold')
    .fontSize(10)
    .text('Packing Checklist', PDF_LEFT + 12, y + 12, { lineBreak: false });
  packingItems(trip)
    .slice(0, 8)
    .forEach((entry, index) => {
      const iy = y + 32 + index * 13;
      doc.rect(PDF_LEFT + 12, iy, 8, 8).strokeColor(PDF_GREEN).stroke();
      if (entry.checked) {
        doc
          .moveTo(PDF_LEFT + 13.5, iy + 4)
          .lineTo(PDF_LEFT + 15.5, iy + 6.5)
          .lineTo(PDF_LEFT + 19, iy + 2)
          .strokeColor(PDF_GREEN)
          .stroke();
      }
      doc
        .fillColor(PDF_INK)
        .font('Helvetica')
        .fontSize(8)
        .text(entry.item, PDF_LEFT + 26, iy - 1, {
          width: packW - 38,
          lineBreak: false,
        });
    });

  const notesX = PDF_LEFT + packW + gap;
  doc
    .fillColor(PDF_GREEN)
    .font('Helvetica-Bold')
    .fontSize(10)
    .text('Notes', notesX + 12, y + 12, { lineBreak: false });
  const notes = tripNotes(trip);
  if (notes) {
    doc
      .fillColor(PDF_INK)
      .font('Helvetica')
      .fontSize(8)
      .text(notes, notesX + 12, y + 30, { width: notesW - 24, height: 106 });
  } else {
    for (let i = 0; i < 6; i += 1) {
      const ly = y + 40 + i * 16;
      doc
        .strokeColor('#d7ddd8')
        .moveTo(notesX + 12, ly)
        .lineTo(notesX + notesW - 12, ly)
        .stroke();
    }
  }

  const sumX = PDF_LEFT + packW + notesW + gap * 2;
  doc
    .fillColor(PDF_GREEN)
    .font('Helvetica-Bold')
    .fontSize(10)
    .text('Trip Summary', sumX + 12, y + 12, { lineBreak: false });
  const rows = [
    ['Duration', `${trip.days?.length || 0} Days`],
    ['Traveller(s)', String(trip.travellersCount || trip.prefs?.travellers || 1)],
    ['Travel Style', titleCase(trip.prefs?.travelStyle)],
    ['Estimated Cost', money(tripTotal(trip))],
  ];
  rows.forEach((row, index) => {
    const ry = y + 36 + index * 24;
    doc
      .fillColor(PDF_MUTED)
      .font('Helvetica')
      .fontSize(8)
      .text(row[0], sumX + 12, ry, { lineBreak: false });
    doc
      .fillColor(PDF_INK)
      .font('Helvetica-Bold')
      .fontSize(9)
      .text(row[1], sumX + 12, ry, {
        width: sumW - 24,
        align: 'right',
        lineBreak: false,
      });
  });
}

export function renderTripSummary(doc, trip) {
  drawHeader(doc, trip);
  drawStats(doc, trip, 128);
  drawFooter(doc);

  let y = 184;
  const days = trip.days || [];
  days.forEach((day, index) => {
    const needed = measureDay(doc, day);
    if (y + needed > PDF_PAGE_H - 48) {
      doc.addPage();
      drawFooter(doc);
      y = 36;
    }
    y += drawDay(doc, day, index, y);
  });

  if (y + 150 > PDF_PAGE_H - 36) {
    doc.addPage();
    drawFooter(doc);
    y = 36;
  }
  drawBottomPanels(doc, trip, Math.min(Math.max(y + 6, PDF_PAGE_H - 190), PDF_PAGE_H - 190));
}

export function streamTripSummary(res, trip) {
  const heading = tripHeading(trip);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${safeFilename(heading, 'GhumDhim-trip')}.pdf"`
  );
  const doc = new PDFDocument({
    size: 'A4',
    margin: 0,
    info: { Title: heading },
  });
  doc.pipe(res);
  renderTripSummary(doc, trip);
  doc.end();
}
