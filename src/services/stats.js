import { db } from '../db/index.js';

function today() {
  return new Date().toISOString().slice(0, 10);
}

function shiftDay(dateStr, days) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function stats({ start, end } = {}) {
  const from = start || today();
  const to = end || from;
  const fromTs = `${from} 00:00:00`;
  const toTs = `${to} 23:59:59`;

  const total = db
    .prepare(
      "SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS ca FROM commandes WHERE created_at BETWEEN ? AND ? AND statut != 'annulee'",
    )
    .get(fromTs, toTs);

  // Compute the same-length period immediately before for delta comparison
  const rangeDays = Math.round((new Date(to) - new Date(from)) / 86400000);
  const prevFrom = shiftDay(from, -(rangeDays + 1));
  const prevTo = shiftDay(from, -1);
  const prevTotal = db
    .prepare(
      "SELECT COUNT(*) AS n, COALESCE(SUM(total),0) AS ca FROM commandes WHERE created_at BETWEEN ? AND ? AND statut != 'annulee'",
    )
    .get(`${prevFrom} 00:00:00`, `${prevTo} 23:59:59`);

  const parMode = db
    .prepare(
      "SELECT mode, COUNT(*) AS n, COALESCE(SUM(total),0) AS ca FROM commandes WHERE created_at BETWEEN ? AND ? AND statut != 'annulee' GROUP BY mode",
    )
    .all(fromTs, toTs);

  const topArticles = db
    .prepare(
      `SELECT l.nom, SUM(l.quantite) AS qte, SUM(l.quantite * l.prix) AS ca
       FROM lignes_commande l
       JOIN commandes c ON c.id = l.commande_id
       WHERE c.created_at BETWEEN ? AND ? AND c.statut != 'annulee'
       GROUP BY l.nom
       ORDER BY qte DESC
       LIMIT 10`,
    )
    .all(fromTs, toTs);

  const parHeure = db
    .prepare(
      `SELECT strftime('%H', created_at) AS heure, COUNT(*) AS n, COALESCE(SUM(total),0) AS ca
       FROM commandes WHERE created_at BETWEEN ? AND ? AND statut != 'annulee'
       GROUP BY heure ORDER BY heure`,
    )
    .all(fromTs, toTs);

  // Daily breakdown (only meaningful for multi-day ranges)
  const parJour = db
    .prepare(
      `SELECT date(created_at) AS jour, COUNT(*) AS n, COALESCE(SUM(total),0) AS ca
       FROM commandes WHERE created_at BETWEEN ? AND ? AND statut != 'annulee'
       GROUP BY jour ORDER BY jour`,
    )
    .all(fromTs, toTs);

  return { periode: { start: from, end: to }, total, prevTotal, parMode, topArticles, parHeure, parJour };
}
