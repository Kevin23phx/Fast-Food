import { Router } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../../public');

const router = Router();

const pages = [
  ['/', 'index.html'],
  ['/commander', 'commander.html'],
  ['/qrcodes', 'qrcodes.html'],
  ['/commande/:id', 'suivi.html'],
];

for (const [route, file] of pages) {
  router.get(route, (req, res) => res.sendFile(path.join(publicDir, file)));
}

export default router;
