import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { checkPassword, createAdminToken, requireAdmin, SESSION_COOKIE } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rate-limit.js';
import * as menuService from '../services/menu.js';
import * as commandesService from '../services/commandes.js';
import { stats } from '../services/stats.js';
import { getNombreTables, setNombreTables } from '../services/settings.js';
import { db } from '../db/index.js';

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = 'public/img';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = file.originalname.replace(ext, '').replace(/[^a-z0-9]/gi, '_');
    cb(null, `${name}_${Date.now()}${ext}`);
  }
});
const upload = multer({ storage });

export default function createAdminRouter(io) {
  const router = Router();

  router.post('/login', loginLimiter, (req, res) => {
    const { password } = req.body || {};
    if (!checkPassword(password)) return res.status(401).json({ erreur: 'Mot de passe invalide' });
    const token = createAdminToken();
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 3600 * 1000,
    });
    res.json({ success: true });
  });

  router.post('/logout', (req, res) => {
    res.clearCookie(SESSION_COOKIE);
    res.json({ success: true });
  });

  router.get('/me', requireAdmin, (req, res) => res.json({ admin: true }));

  router.post('/upload', requireAdmin, upload.single('image'), (req, res) => {
    if (!req.file) return res.status(400).json({ erreur: 'Fichier requis' });
    res.json({ filename: req.file.filename });
  });

  // --- Menu CRUD ---
  router.get('/menu', requireAdmin, (req, res) => {
    res.json({
      categories: menuService.listCategories(),
      articles: menuService.listArticles(),
    });
  });

  router.post('/articles', requireAdmin, (req, res) => {
    try {
      const a = menuService.createArticle(req.body);
      io.emit('menu-maj');
      res.json(a);
    } catch (err) {
      res.status(400).json({ erreur: err.message });
    }
  });

  router.put('/articles/:id', requireAdmin, (req, res) => {
    try {
      const a = menuService.updateArticle(parseInt(req.params.id, 10), req.body);
      io.emit('menu-maj');
      res.json(a);
    } catch (err) {
      res.status(400).json({ erreur: err.message });
    }
  });

  router.delete('/articles/:id', requireAdmin, (req, res) => {
    menuService.deleteArticle(parseInt(req.params.id, 10));
    io.emit('menu-maj');
    res.json({ success: true });
  });

  router.post('/categories', requireAdmin, (req, res) => {
    const { slug, nom, image, ordre = 0 } = req.body || {};
    if (!slug || !nom) return res.status(400).json({ erreur: 'slug et nom requis' });
    try {
      const r = db.prepare('INSERT INTO categories (slug, nom, image, ordre) VALUES (?, ?, ?, ?)').run(slug, nom, image, ordre);
      io.emit('menu-maj');
      res.json({ id: r.lastInsertRowid });
    } catch (err) {
      res.status(400).json({ erreur: err.message });
    }
  });

  router.put('/categories/:id', requireAdmin, (req, res) => {
    const { nom, image, ordre } = req.body || {};
    const id = parseInt(req.params.id, 10);
    const fields = [];
    const vals = [];
    if (nom !== undefined) { fields.push('nom = ?'); vals.push(nom); }
    if (image !== undefined) { fields.push('image = ?'); vals.push(image); }
    if (ordre !== undefined) { fields.push('ordre = ?'); vals.push(ordre); }
    if (!fields.length) return res.json({ success: true });
    db.prepare(`UPDATE categories SET ${fields.join(', ')} WHERE id = ?`).run(...vals, id);
    io.emit('menu-maj');
    res.json({ success: true });
  });

  router.delete('/categories/:id', requireAdmin, (req, res) => {
    const id = parseInt(req.params.id, 10);
    const count = db.prepare('SELECT COUNT(*) AS n FROM articles WHERE categorie_id = ?').get(id).n;
    if (count > 0) return res.status(400).json({ erreur: 'Catégorie non vide' });
    db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    io.emit('menu-maj');
    res.json({ success: true });
  });

  // --- Commandes (historique complet) ---
  router.get('/commandes', requireAdmin, (req, res) => {
    const limit = parseInt(req.query.limit, 10) || 200;
    const since = req.query.since || null;
    res.json(commandesService.listAll({ limit, since }));
  });

  // --- Settings ---
  router.get('/settings', requireAdmin, (req, res) => {
    res.json({ nombreTables: getNombreTables() });
  });

  router.put('/settings', requireAdmin, (req, res) => {
    try {
      if (req.body?.nombreTables !== undefined) {
        setNombreTables(req.body.nombreTables);
      }
      res.json({ success: true, nombreTables: getNombreTables() });
    } catch (err) {
      res.status(400).json({ erreur: err.message });
    }
  });

  // --- Stats ---
  router.get('/stats', requireAdmin, (req, res) => {
    res.json(stats({ start: req.query.start, end: req.query.end }));
  });

  return router;
}
