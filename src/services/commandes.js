import crypto from 'node:crypto';
import { db } from '../db/index.js';
import { getArticleById } from './menu.js';

const STATUTS = ['nouvelle', 'en_preparation', 'prete', 'terminee', 'remise'];

function hydrate(commande, { includeToken = false } = {}) {
  if (!commande) return null;
  const items = db
    .prepare('SELECT article_id, nom, prix, quantite, notes FROM lignes_commande WHERE commande_id = ?')
    .all(commande.id)
    .map((l) => ({ id: l.article_id, nom: l.nom, prix: l.prix, quantite: l.quantite, notes: l.notes }));
  const out = {
    id: commande.id,
    mode: commande.mode,
    table: commande.table_num,
    client: commande.client,
    total: commande.total,
    statut: commande.statut,
    date: commande.created_at,
    items,
  };
  if (includeToken) out.token = commande.token;
  return out;
}

export function verifyOrderToken(id, token) {
  if (!token || typeof token !== 'string') return false;
  const row = db.prepare('SELECT token FROM commandes WHERE id = ?').get(id);
  if (!row?.token) return false;
  const a = Buffer.from(row.token);
  const b = Buffer.from(token);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function listActives() {
  const rows = db
    .prepare("SELECT * FROM commandes WHERE statut NOT IN ('terminee','remise') ORDER BY id")
    .all();
  return rows.map(hydrate);
}

export function listAll({ limit = 200, since = null } = {}) {
  const rows = since
    ? db.prepare('SELECT * FROM commandes WHERE created_at >= ? ORDER BY id DESC LIMIT ?').all(since, limit)
    : db.prepare('SELECT * FROM commandes ORDER BY id DESC LIMIT ?').all(limit);
  return rows.map(hydrate);
}

export function findById(id) {
  const row = db.prepare('SELECT * FROM commandes WHERE id = ?').get(id);
  return hydrate(row);
}

// items: [{ id, quantite, notes? }]
// Limites de défense contre les payloads abusifs.
const MAX_ITEMS = 50;
const MAX_QTE = 99;

export function create({ mode, table = null, client = null, items }) {
  if (!Array.isArray(items) || items.length === 0) throw new Error('Articles requis');
  if (items.length > MAX_ITEMS) throw new Error('Trop d\'articles dans la commande');

  // Résolution des articles depuis la base (source de vérité pour nom/prix)
  const resolved = items.map((it) => {
    const art = getArticleById(it.id);
    if (!art) throw new Error(`Article introuvable: ${it.id}`);
    if (art.disponible !== 1) throw new Error(`Article indisponible: ${art.nom}`);
    const qte = parseInt(it.quantite, 10);
    if (isNaN(qte) || qte < 1 || qte > MAX_QTE) throw new Error('Quantité invalide');
    return { article_id: art.id, nom: art.nom, prix: art.prix, quantite: qte, notes: it.notes?.trim() || null };
  });

  const total = resolved.reduce((s, l) => s + l.prix * l.quantite, 0);
  const token = crypto.randomBytes(16).toString('hex');
  const createdAt = new Date().toISOString().replace('T', ' ').slice(0, 19); // UTC, compatible stats.js

  const tx = db.transaction(() => {
    const { lastInsertRowid } = db
      .prepare(
        'INSERT INTO commandes (mode, table_num, client, total, statut, created_at, token) VALUES (?, ?, ?, ?, ?, ?, ?)',
      )
      .run(mode, table, client, total, 'nouvelle', createdAt, token);
    const insertLigne = db.prepare(
      'INSERT INTO lignes_commande (commande_id, article_id, nom, prix, quantite, notes) VALUES (?, ?, ?, ?, ?, ?)',
    );
    for (const l of resolved) {
      insertLigne.run(lastInsertRowid, l.article_id, l.nom, l.prix, l.quantite, l.notes);
    }
    return lastInsertRowid;
  });

  const id = tx();
  return findByIdWithToken(id);
}

export function findByIdWithToken(id) {
  const row = db.prepare('SELECT * FROM commandes WHERE id = ?').get(id);
  return hydrate(row, { includeToken: true });
}

export function updateStatut(id, statut) {
  if (!STATUTS.includes(statut)) throw new Error(`Statut invalide: ${statut}`);
  const res = db.prepare('UPDATE commandes SET statut = ? WHERE id = ?').run(statut, id);
  if (res.changes === 0) return null;
  return findById(id);
}

export { STATUTS };
