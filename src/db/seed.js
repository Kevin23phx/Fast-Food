import { db, isMenuEmpty } from './index.js';
import { menuInitial as legacyMenu } from './seed-data.js';

export function seed({ force = false } = {}) {
  if (!force && !isMenuEmpty()) {
    console.log('Base déjà initialisée, seed ignoré.');
    return;
  }

  const insertCat = db.prepare(
    'INSERT INTO categories (slug, nom, ordre) VALUES (?, ?, ?)',
  );
  const insertArt = db.prepare(
    'INSERT INTO articles (categorie_id, nom, prix, description, disponible, ordre) VALUES (?, ?, ?, ?, 1, ?)',
  );

  const tx = db.transaction(() => {
    if (force) {
      db.exec('DELETE FROM lignes_commande; DELETE FROM articles; DELETE FROM categories;');
    }
    let catOrdre = 0;
    for (const [slug, cat] of Object.entries(legacyMenu)) {
      const { lastInsertRowid } = insertCat.run(slug, cat.nom, catOrdre++);
      let artOrdre = 0;
      for (const item of cat.items) {
        insertArt.run(lastInsertRowid, item.nom, item.prix, item.desc ?? null, artOrdre++);
      }
    }
  });

  tx();
  console.log('Menu initial chargé en base.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const force = process.argv.includes('--force');
  seed({ force });
  process.exit(0);
}
