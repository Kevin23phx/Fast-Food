import { db } from '../db/index.js';

// Retourne le menu au format { slug: { nom, items: [...] } }
// Structure conservée pour compatibilité avec le client existant.
export function getMenu({ includeUnavailable = false } = {}) {
  const cats = db
    .prepare('SELECT id, slug, nom, image FROM categories ORDER BY ordre, id')
    .all();

  const artsStmt = includeUnavailable
    ? db.prepare(
        'SELECT id, categorie_id, nom, prix, description, disponible FROM articles WHERE categorie_id = ? ORDER BY ordre, id',
      )
    : db.prepare(
        'SELECT id, categorie_id, nom, prix, description, disponible FROM articles WHERE categorie_id = ? AND disponible = 1 ORDER BY ordre, id',
      );

  const menu = {};
  for (const cat of cats) {
    const articles = artsStmt.all(cat.id).map((a) => ({
      id: a.id,
      nom: a.nom,
      prix: a.prix,
      desc: a.description ?? undefined,
      disponible: a.disponible === 1,
    }));
    menu[cat.slug] = { nom: cat.nom, image: cat.image, items: articles };
  }
  return menu;
}

export function getArticleById(id) {
  return db.prepare('SELECT * FROM articles WHERE id = ?').get(id);
}

export function listArticles() {
  return db
    .prepare(
      `SELECT a.*, c.slug AS categorie_slug, c.nom AS categorie_nom
       FROM articles a JOIN categories c ON c.id = a.categorie_id
       ORDER BY c.ordre, a.ordre, a.id`,
    )
    .all();
}

export function listCategories() {
  return db.prepare('SELECT * FROM categories ORDER BY ordre, id').all();
}

export function createArticle({ categorie_id, nom, prix, description = null, disponible = 1, ordre = 0 }) {
  const { lastInsertRowid } = db
    .prepare(
      'INSERT INTO articles (categorie_id, nom, prix, description, disponible, ordre) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(categorie_id, nom, prix, description, disponible, ordre);
  return getArticleById(lastInsertRowid);
}

export function updateArticle(id, fields) {
  const allowed = ['categorie_id', 'nom', 'prix', 'description', 'disponible', 'ordre'];
  const keys = Object.keys(fields).filter((k) => allowed.includes(k));
  if (!keys.length) return getArticleById(id);
  const sets = keys.map((k) => `${k} = ?`).join(', ');
  const values = keys.map((k) => fields[k]);
  db.prepare(`UPDATE articles SET ${sets} WHERE id = ?`).run(...values, id);
  return getArticleById(id);
}

export function deleteArticle(id) {
  db.prepare('DELETE FROM articles WHERE id = ?').run(id);
}
