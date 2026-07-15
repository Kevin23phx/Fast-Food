// Menu initial — utilisé uniquement pour peupler la base au premier démarrage.
// Après seed, la source de vérité est la base SQLite.
export const menuInitial = {
  poulet_pane: {
    nom: 'Poulet Pané',
    items: [
      { nom: '4 Pièces + Frites', prix: 3500 },
      { nom: '6 Pièces + Frites', prix: 5000 },
      { nom: '10 Pièces + Frites', prix: 8000 },
    ],
  },
  shawarma: {
    nom: 'Shawarma',
    items: [
      { nom: 'Shawarma Saucisse', prix: 1000 },
      { nom: 'Shawarma Viande Hachée', prix: 1250 },
      { nom: 'Shawarma Frite', prix: 1500 },
      { nom: 'Shawarma Mixte', prix: 2000 },
    ],
  },
  burger: {
    nom: 'Burger',
    items: [
      { nom: 'Burger Classic', prix: 1000 },
      { nom: 'Cheese Burger', prix: 1500 },
      { nom: 'Burger Double Steak', prix: 2500 },
    ],
  },
  panini: {
    nom: 'Panini',
    items: [
      { nom: 'Panini Base', prix: 600, desc: 'Pain + œuf + mayonnaise + ketchup + viande hachée' },
      { nom: 'Panini Simple', prix: 700, desc: 'Pain + œuf + mayonnaise + ketchup + saucisson' },
      { nom: 'Panini Composé', prix: 800, desc: 'Pain + œuf + mayonnaise + ketchup + viande hachée + saucisson' },
      { nom: 'Panini Full Option', prix: 1000, desc: 'Pain + œuf + mayonnaise + ketchup + viande hachée + saucisson + jambon ou pâté' },
      { nom: 'Panini Saucisse Fumée', prix: 1000, desc: 'Pain + œuf + mayonnaise + ketchup + saucisse fumée + légumes' },
      { nom: 'Panini Fromage', prix: 1250, desc: 'Pain + œuf + mayo + ketchup + viande hachée + saucissons + jambon ou pâté + fromage' },
      { nom: 'Panini Double Fromage', prix: 1500, desc: 'Pain + œuf + mayo + ketchup + viande hachée + saucissons + jambon ou pâté + fromage x2' },
      { nom: 'Panini Fast Food', prix: 2000, desc: 'Base + œuf x2 + viande hachée x2 + saucisson x2 + jambon/pâté x2 + fromage x2' },
    ],
  },
  tacos: {
    nom: 'Tacos',
    items: [
      { nom: 'Tacos Steak', prix: 1500 },
      { nom: 'Tacos Kefta', prix: 1500 },
      { nom: 'Tacos Poulet', prix: 2500 },
      { nom: 'Tacos Mixte', prix: 2500 },
      { nom: 'Tacos Full Option', prix: 3000 },
    ],
  },
  boissons: {
    nom: 'Boissons',
    items: [
      { nom: 'Eau Minérale', prix: 500 },
      { nom: 'Coca-Cola', prix: 500 },
      { nom: 'Fanta', prix: 500 },
      { nom: 'Sprite', prix: 500 },
      { nom: 'Jus de Gingembre', prix: 700 },
      { nom: 'Jus de Bissap', prix: 700 },
      { nom: 'Jus de Baobab (Bouye)', prix: 700 },
      { nom: 'Jus de Mangue', prix: 700 },
      { nom: 'Jus de Tamarin (Dakhar)', prix: 700 },
      { nom: 'Cocktail Maison', prix: 1000 },
    ],
  },
  alcools: {
    nom: 'Alcools',
    items: [
      { nom: 'Bière Flag', prix: 1000 },
      { nom: 'Bière Gazelle', prix: 1000 },
      { nom: 'Bière Castel', prix: 1000 },
      { nom: 'Bière 33 Export', prix: 1200 },
      { nom: 'Bière Heineken', prix: 1500 },
      { nom: 'Whisky (dose)', prix: 2000 },
      { nom: 'Rhum (dose)', prix: 1500 },
      { nom: 'Vin Rouge (verre)', prix: 1500 },
      { nom: 'Vin Blanc (verre)', prix: 1500 },
    ],
  },
};
