import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../../data');
const dbPath = path.join(dataDir, 'snacktime.db');
const schemaPath = path.join(__dirname, 'schema.sql');

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

const schema = fs.readFileSync(schemaPath, 'utf8');
db.exec(schema);

runMigrations();

function hasColumn(table, column) {
  return db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
}

function articleFkIsSetNull() {
  const fks = db.prepare(`PRAGMA foreign_key_list(lignes_commande)`).all();
  const articleFk = fks.find((f) => f.table === 'articles');
  return articleFk?.on_delete === 'SET NULL';
}

function randomToken() {
  return crypto.randomBytes(16).toString('hex');
}

function runMigrations() {
  // 1. commandes.token : colonne + backfill.
  if (!hasColumn('commandes', 'token')) {
    db.exec('ALTER TABLE commandes ADD COLUMN token TEXT');
  }
  const toBackfill = db.prepare('SELECT id FROM commandes WHERE token IS NULL').all();
  if (toBackfill.length) {
    const upd = db.prepare('UPDATE commandes SET token = ? WHERE id = ?');
    const tx = db.transaction((rows) => {
      for (const r of rows) upd.run(randomToken(), r.id);
    });
    tx(toBackfill);
  }

  // 2. lignes_commande.article_id : reconstruction si la FK n'est pas ON DELETE SET NULL.
  if (!articleFkIsSetNull()) {
    db.pragma('foreign_keys = OFF');
    const rebuild = db.transaction(() => {
      db.exec(`
        CREATE TABLE lignes_commande_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          commande_id INTEGER NOT NULL REFERENCES commandes(id) ON DELETE CASCADE,
          article_id INTEGER REFERENCES articles(id) ON DELETE SET NULL,
          nom TEXT NOT NULL,
          prix INTEGER NOT NULL,
          quantite INTEGER NOT NULL,
          notes TEXT
        );
        INSERT INTO lignes_commande_new (id, commande_id, article_id, nom, prix, quantite, notes)
          SELECT id, commande_id, article_id, nom, prix, quantite, notes FROM lignes_commande;
        DROP TABLE lignes_commande;
        ALTER TABLE lignes_commande_new RENAME TO lignes_commande;
        CREATE INDEX IF NOT EXISTS idx_lignes_commande ON lignes_commande(commande_id);
      `);
    });
    rebuild();
    db.pragma('foreign_keys = ON');
  }
}

export function isMenuEmpty() {
  const row = db.prepare('SELECT COUNT(*) AS n FROM articles').get();
  return row.n === 0;
}

export function closeDb() {
  try { db.close(); } catch {}
}
