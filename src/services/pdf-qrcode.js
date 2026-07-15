import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { config } from '../config.js';
import { getNombreTables } from './settings.js';

const MM = 2.83464567; // 1mm ≈ 2.83pt

async function qrBuffer(url, size = 300) {
  return QRCode.toBuffer(url, { width: size, margin: 1, errorCorrectionLevel: 'M' });
}

function drawHeader(doc, title, subtitle) {
  doc.fontSize(14).fillColor('#c0392b').text(config.restaurantName, { align: 'center' });
  doc.moveDown(0.3);
  doc.fontSize(20).fillColor('#000').text(title, { align: 'center' });
  if (subtitle) {
    doc.moveDown(0.2);
    doc.fontSize(10).fillColor('#555').text(subtitle, { align: 'center' });
  }
}

// Un QR code plein format, 80mm x 80mm de contenu centré sur A6
async function renderSingle(doc, { url, label, subtitle }) {
  const buf = await qrBuffer(url, 400);
  const qrSize = 50 * MM;
  const pageW = doc.page.width;
  const pageH = doc.page.height;

  doc.y = 30 * MM;
  drawHeader(doc, label, subtitle);
  const x = (pageW - qrSize) / 2;
  const y = doc.y + 10;
  doc.image(buf, x, y, { width: qrSize, height: qrSize });
  doc.y = y + qrSize + 10;
  doc.fontSize(11).fillColor('#333').text('Scannez pour commander', { align: 'center' });
  // Footer URL
  doc.moveDown(1).fontSize(8).fillColor('#888').text(url, { align: 'center' });
}

export async function pdfSingleTable(res, tableNum) {
  const doc = new PDFDocument({ size: 'A6', margin: 10 * MM });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="qr-table-${tableNum}.pdf"`);
  doc.pipe(res);
  const url = `${config.baseUrl}/commander?table=${tableNum}`;
  await renderSingle(doc, { url, label: `TABLE ${tableNum}`, subtitle: null });
  doc.end();
}

export async function pdfComptoirEmporter(res) {
  const doc = new PDFDocument({ size: 'A5', margin: 10 * MM });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'inline; filename="qr-comptoir-emporter.pdf"');
  doc.pipe(res);
  const url = `${config.baseUrl}/commander?mode=emporter`;
  await renderSingle(doc, { url, label: 'COMMANDE À EMPORTER', subtitle: 'Scannez avec votre téléphone' });
  doc.end();
}

// Planche A4 : 6 QR codes par page (2 colonnes x 3 lignes)
export async function pdfPlancheTables(res) {
  const doc = new PDFDocument({ size: 'A4', margin: 10 * MM });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'inline; filename="qr-tables-planche.pdf"');
  doc.pipe(res);

  const pageW = doc.page.width;
  const pageH = doc.page.height;
  const cols = 2;
  const rows = 3;
  const cellW = (pageW - 20 * MM) / cols;
  const cellH = (pageH - 20 * MM) / rows;
  const qrSize = Math.min(cellW, cellH) * 0.55;

  const nTables = getNombreTables();
  for (let i = 1; i <= nTables; i++) {
    const idxOnPage = (i - 1) % (cols * rows);
    if (i > 1 && idxOnPage === 0) doc.addPage();
    const col = idxOnPage % cols;
    const row = Math.floor(idxOnPage / cols);
    const cellX = 10 * MM + col * cellW;
    const cellY = 10 * MM + row * cellH;

    const url = `${config.baseUrl}/commander?table=${i}`;
    const buf = await qrBuffer(url, 300);

    doc
      .fontSize(10)
      .fillColor('#c0392b')
      .text(config.restaurantName, cellX, cellY + 4, { width: cellW, align: 'center' });
    doc
      .fontSize(16)
      .fillColor('#000')
      .text(`TABLE ${i}`, cellX, cellY + 18, { width: cellW, align: 'center' });

    const qrX = cellX + (cellW - qrSize) / 2;
    const qrY = cellY + 40;
    doc.image(buf, qrX, qrY, { width: qrSize, height: qrSize });

    doc
      .fontSize(9)
      .fillColor('#555')
      .text('Scannez pour commander', cellX, qrY + qrSize + 6, { width: cellW, align: 'center' });
  }

  doc.end();
}
