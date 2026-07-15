import express from 'express';
import cookieParser from 'cookie-parser';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';

import { config } from './config.js';
import { db, closeDb, isMenuEmpty } from './db/index.js';
import { seed } from './db/seed.js';
import {
  requireAdmin,
  requireCuisine,
  verifyToken,
  SESSION_COOKIE,
  CUISINE_COOKIE,
} from './middleware/auth.js';
import { verifyOrderToken } from './services/commandes.js';
import apiMenu from './routes/api-menu.js';
import createCommandesRouter from './routes/api-commandes.js';
import apiQrcodes from './routes/api-qrcodes.js';
import createAdminRouter from './routes/api-admin.js';
import apiCuisine from './routes/api-cuisine.js';
import pagesRouter from './routes/pages.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.resolve(__dirname, '../public');

/** Parse raw cookie header without relying on cookie-parser (utilisé pour socket.io). */
function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function createApp() {
  if (isMenuEmpty()) seed();

  const app = express();
  const server = http.createServer(app);
  const io = new Server(server);

  // ── Middlewares globaux ───────────────────────────────────────────────
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser(config.cookieSecret));
  app.use(express.static(publicDir, { maxAge: 0, etag: true }));

  // ── Santé ─────────────────────────────────────────────────────────────
  app.get('/healthz', (_req, res) => {
    try {
      db.prepare('SELECT 1').get();
      res.json({ status: 'ok' });
    } catch (err) {
      res.status(503).json({ status: 'error', detail: err.message });
    }
  });

  // ── API ───────────────────────────────────────────────────────────────
  app.use('/api', apiMenu);
  app.use('/api', createCommandesRouter(io));
  app.use('/api', apiQrcodes);
  app.use('/api/admin', createAdminRouter(io));
  app.use('/api/cuisine', apiCuisine);

  // ── Pages cuisine ─────────────────────────────────────────────────────
  app.get('/cuisine/login', (_req, res) => res.sendFile(path.join(publicDir, 'cuisine-login.html')));
  app.get('/cuisine', requireCuisine, (_req, res) => res.sendFile(path.join(publicDir, 'cuisine.html')));

  // ── Pages admin ───────────────────────────────────────────────────────
  app.get('/admin/login', (_req, res) => res.sendFile(path.join(publicDir, 'admin/login.html')));
  app.get(['/admin', '/admin/'], requireAdmin, (_req, res) =>
    res.sendFile(path.join(publicDir, 'admin/index.html')),
  );
  app.get('/admin/menu', requireAdmin, (_req, res) =>
    res.sendFile(path.join(publicDir, 'admin/menu.html')),
  );
  app.get('/admin/commandes', requireAdmin, (_req, res) =>
    res.sendFile(path.join(publicDir, 'admin/commandes.html')),
  );
  app.get('/admin/stats', requireAdmin, (_req, res) =>
    res.sendFile(path.join(publicDir, 'admin/stats.html')),
  );
  app.get('/admin/qrcodes', requireAdmin, (_req, res) =>
    res.sendFile(path.join(publicDir, 'admin/qrcodes.html')),
  );

  app.use('/', pagesRouter);

  // ── Gestionnaire d'erreurs global ─────────────────────────────────────
  app.use((err, req, res, next) => {
    console.error('[ERR]', err);
    if (res.headersSent) return next(err);
    res.status(500).json({ erreur: 'Erreur serveur' });
  });

  // ── Socket.io : authentification par handshake ────────────────────────
  // Chaque socket est soit "cuisine" (cookie valide) soit rien.
  // Les abonnements aux commandes individuelles se font via join-order.
  io.use((socket, next) => {
    const cookies = parseCookies(socket.handshake.headers.cookie);
    const isCuisine =
      verifyToken(cookies[CUISINE_COOKIE], 'cuisine') ||
      verifyToken(cookies[SESSION_COOKIE], 'admin');
    socket.data.isCuisine = isCuisine;
    next();
  });

  io.on('connection', (socket) => {
    if (socket.data.isCuisine) {
      socket.join('cuisine');
    }

    // Client de suivi : s'abonne à sa propre commande avec le token.
    socket.on('join-order', ({ id, token } = {}) => {
      const numId = parseInt(id, 10);
      if (!isNaN(numId) && verifyOrderToken(numId, token)) {
        socket.join(`order:${numId}`);
      }
    });
  });

  return { app, server, io };
}

export function startServer() {
  const { server } = createApp();

  server.listen(config.port, '0.0.0.0', () => {
    console.log(`${config.restaurantName} - Serveur démarré sur le port ${config.port}`);
    console.log(`Local :    http://localhost:${config.port}`);
    console.log(`Cuisine :  ${config.baseUrl}/cuisine`);
    console.log(`Admin :    ${config.baseUrl}/admin`);
    console.log(`QR Codes : ${config.baseUrl}/admin/qrcodes`);
  });

  // ── Arrêt propre ──────────────────────────────────────────────────────
  function shutdown(signal) {
    console.log(`\n[${signal}] Arrêt en cours…`);
    server.close(() => {
      closeDb();
      console.log('[shutdown] Serveur et base fermés.');
      process.exit(0);
    });
    // Force-kill si le serveur ne se ferme pas dans les 10 s.
    setTimeout(() => { closeDb(); process.exit(1); }, 10_000).unref();
  }

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}
