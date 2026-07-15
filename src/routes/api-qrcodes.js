import { Router } from 'express';
import QRCode from 'qrcode';
import { config } from '../config.js';
import { getNombreTables } from '../services/settings.js';
import { pdfSingleTable, pdfPlancheTables, pdfComptoirEmporter } from '../services/pdf-qrcode.js';

const router = Router();

router.get('/qrcodes', async (req, res) => {
  const host = config.baseUrl;
  const qrcodes = [];

  const urlEmporter = `${host}/commander?mode=emporter`;
  qrcodes.push({
    table: null,
    label: 'Emporter',
    url: urlEmporter,
    qr: await QRCode.toDataURL(urlEmporter, { width: 300, margin: 2 }),
  });

  const nTables = getNombreTables();
  for (let i = 1; i <= nTables; i++) {
    const url = `${host}/commander?table=${i}`;
    qrcodes.push({
      table: i,
      label: `Table ${i}`,
      url,
      qr: await QRCode.toDataURL(url, { width: 300, margin: 2 }),
    });
  }

  res.json(qrcodes);
});

router.get('/qrcodes/pdf', (req, res, next) => {
  pdfPlancheTables(res).catch(next);
});

router.get('/qrcodes/pdf/emporter', (req, res, next) => {
  pdfComptoirEmporter(res).catch(next);
});

router.get('/qrcodes/pdf/:table', (req, res, next) => {
  const n = parseInt(req.params.table, 10);
  if (isNaN(n) || n < 1 || n > getNombreTables()) {
    return res.status(400).json({ erreur: 'Table invalide' });
  }
  pdfSingleTable(res, n).catch(next);
});

export default router;
