import { db } from '../db/index.js';
import { config } from '../config.js';

const getStmt = db.prepare('SELECT valeur FROM settings WHERE cle = ?');
const setStmt = db.prepare(
  'INSERT INTO settings (cle, valeur) VALUES (?, ?) ON CONFLICT(cle) DO UPDATE SET valeur = excluded.valeur',
);

export function getSetting(key, fallback = null) {
  const row = getStmt.get(key);
  return row ? row.valeur : fallback;
}

export function setSetting(key, value) {
  setStmt.run(key, String(value));
}

export function getNombreTables() {
  const v = getSetting('nombre_tables');
  if (v == null) return config.nombreTables;
  const n = parseInt(v, 10);
  return isNaN(n) ? config.nombreTables : n;
}

export function setNombreTables(n) {
  const val = parseInt(n, 10);
  if (isNaN(val) || val < 1 || val > 500) throw new Error('Nombre de tables invalide (1-500)');
  setSetting('nombre_tables', val);
  return val;
}
