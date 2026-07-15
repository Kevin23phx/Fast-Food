// ── Récupération du mode (table ou emporter) ────────────────────────
const params = new URLSearchParams(window.location.search);
const tableNum = params.get('table');
const modeEmporter = params.get('mode') === 'emporter';
let clientNom = '';
let diaporamaInterval = null;

if (modeEmporter) {
  // Mode emporter : page d'accueil d'abord
  document.getElementById('welcomeScreen').style.display = 'flex';
  document.getElementById('welcomeTableInfo').textContent = 'Commande à emporter';
  lancerDiaporama();
} else if (tableNum && !isNaN(parseInt(tableNum))) {
  // Mode sur place : page d'accueil d'abord
  document.getElementById('welcomeScreen').style.display = 'flex';
  document.getElementById('welcomeTableInfo').textContent = 'Table ' + tableNum;
  lancerDiaporama();
} else {
  // Pas de table ni mode emporter
  document.getElementById('erreurTable').style.display = 'flex';
}

// ── Diaporama d'accueil ──────────────────────────────────────────────
function lancerDiaporama() {
  const slides = document.querySelectorAll('.welcome-slide');
  let current = 0;
  diaporamaInterval = setInterval(() => {
    slides[current].classList.remove('active');
    current = (current + 1) % slides.length;
    slides[current].classList.add('active');
  }, 4500);
}

// ── Bouton "Passer commande" ─────────────────────────────────────────
function lancerCommande() {
  try {
    if (diaporamaInterval) clearInterval(diaporamaInterval);
    document.getElementById('welcomeScreen').style.display = 'none';

    if (modeEmporter) {
      // Emporter : demander le nom
      document.getElementById('emporterForm').style.display = 'flex';
    } else {
      // Sur place : directement au menu
      document.getElementById('appClient').style.display = 'block';
      document.getElementById('numTable').textContent = tableNum;
      chargerMenu();
    }
  } catch (err) {
    console.error('Erreur lancerCommande:', err);
    alert('Erreur: ' + err.message);
  }
}

// ── Valider le nom pour mode emporter ────────────────────────────────
function validerNom() {
  const input = document.getElementById('clientNom');
  const nom = input.value.trim();

  if (nom.length < 2) {
    input.style.borderColor = '#c0392b';
    input.placeholder = 'Veuillez entrer votre nom';
    return;
  }

  clientNom = nom;
  document.getElementById('emporterForm').style.display = 'none';
  document.getElementById('appClient').style.display = 'block';
  document.getElementById('tableInfo').innerHTML = 'Emporter &mdash; <strong>' + escapeHtml(nom) + '</strong>';
  chargerMenu();
}

// Valider avec Entrée
document.getElementById('clientNom').addEventListener('keypress', function(e) {
  if (e.key === 'Enter') validerNom();
});

// ── État de l'application ────────────────────────────────────────────
let menuData = {};
let panier = {};

const icones = {
  poulet_pane: '&#127831;',
  shawarma: '&#127791;',
  burger: '&#127828;',
  panini: '&#129366;',
  tacos: '&#127790;',
  boissons: '&#129380;',
  alcools: '&#127866;'
};

// ── Charger le menu ──────────────────────────────────────────────────
async function chargerMenu() {
  try {
    document.getElementById('menuContainer').innerHTML =
      '<div style="text-align:center;padding:60px 20px;color:#666;"><p>Chargement du menu...</p></div>';
    const res = await fetch('/api/menu');
    menuData = await res.json();
    afficherMenu();
  } catch (err) {
    console.error('Erreur chargement menu:', err);
    document.getElementById('menuContainer').innerHTML =
      '<div style="text-align:center;padding:40px;color:#666;">' +
      '<p>Impossible de charger le menu.</p>' +
      '<button onclick="chargerMenu()" style="margin-top:12px;padding:10px 24px;background:#c0392b;color:#fff;border:none;border-radius:8px;font-size:14px;cursor:pointer;">Réessayer</button>' +
      '</div>';
  }
}

// ── Mapping des images de catégories (noms exacts des fichiers) ──────
const imageMapping = {
  poulet_pane: 'Poulet_Pane.jpeg',
  shawarma: 'Shawarma.jpeg',
  burger: 'burger.jpeg',
  panini: 'Panini.jpeg',
  tacos: 'Tacos.jpeg',
  boissons: 'boisson.jpeg',
  alcools: 'Alcool.jpeg'
};

// ── Afficher le menu (Vue Catégories) ────────────────────────────────
function afficherMenu() {
  const nav = document.getElementById('categoriesNav');
  const container = document.getElementById('menuContainer');
  
  // Masquer la nav horizontale dans la vue catégories
  if (nav) nav.style.display = 'none';
  container.innerHTML = '';

  const grid = document.createElement('div');
  grid.className = 'category-grid';

  const categories = Object.keys(menuData);

  categories.forEach(cle => {
    const cat = menuData[cle];
    const card = document.createElement('div');
    card.className = 'category-card';
    card.onclick = () => showCategoryItems(cle);
    
    // Priorité à l'image en DB, sinon fallback sur le mapping, sinon slug.jpeg
    const imgFile = cat.image || imageMapping[cle] || (cle + '.jpeg');
    card.innerHTML = `
      <div class="category-image" style="background-image: url('/img/${imgFile}')">
        <div class="category-overlay">
          <h3>${cat.nom}</h3>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });

  container.appendChild(grid);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Afficher les items d'une catégorie ──────────────────────────────
function showCategoryItems(cle) {
  const container = document.getElementById('menuContainer');
  const cat = menuData[cle];
  const imgFile = cat.image || imageMapping[cle] || (cle + '.jpeg');
  
  container.innerHTML = `
    <div class="category-header-detail" style="background-image: url('/img/${imgFile}')">
      <button class="btn-back" onclick="afficherMenu()">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>
        Retour
      </button>
      <div class="category-header-overlay">
        <h2>${cat.nom}</h2>
      </div>
    </div>
    <div class="menu-items section-items-animate">
      ${cat.items.map(item => renderMenuItem(item)).join('')}
    </div>
  `;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Rendre un item du menu ───────────────────────────────────────────
function renderMenuItem(item) {
  const qte = panier[item.id] ? panier[item.id].quantite : 0;
  return `
    <div class="menu-item" id="item-${item.id}" onclick="modifierQuantite('${item.id}', 1)">
      <div class="item-info">
        <h3>${item.nom}</h3>
        ${item.desc ? `<div class="desc">${item.desc}</div>` : ''}
      </div>
      <div class="item-prix">${formatPrix(item.prix)}</div>
      <div class="item-actions" onclick="event.stopPropagation()">
        <button class="btn-quantite" onclick="modifierQuantite('${item.id}', -1)" style="${qte === 0 ? 'opacity:0;pointer-events:none' : ''}">−</button>
        <span class="quantite" id="qte-${item.id}">${qte || ''}</span>
        <button class="btn-quantite" onclick="modifierQuantite('${item.id}', 1)">+</button>
      </div>
    </div>`;
}

// ── Modifier la quantité ─────────────────────────────────────────────
function modifierQuantite(itemId, delta) {
  let itemTrouve = null;
  for (const cat of Object.values(menuData)) {
    itemTrouve = cat.items.find(i => i.id == itemId);
    if (itemTrouve) break;
  }
  if (!itemTrouve) return;

  if (!panier[itemId]) {
    panier[itemId] = { ...itemTrouve, quantite: 0 };
  }

  panier[itemId].quantite += delta;

  if (panier[itemId].quantite <= 0) {
    delete panier[itemId];
  }

  majAffichageItem(itemId);
  majPanierFlottant();
}

// ── Mise à jour affichage d'un item ──────────────────────────────────
function majAffichageItem(itemId) {
  const qte = panier[itemId] ? panier[itemId].quantite : 0;
  const qteEl = document.getElementById('qte-' + itemId);
  if (qteEl) {
    qteEl.textContent = qte || '';
  }

  const itemEl = document.getElementById('item-' + itemId);
  if (itemEl) {
    const btnMoins = itemEl.querySelector('.btn-quantite');
    if (btnMoins) {
      btnMoins.style.opacity = qte === 0 ? '0' : '1';
      btnMoins.style.pointerEvents = qte === 0 ? 'none' : 'auto';
    }
  }
}

// ── Mise à jour du panier flottant ───────────────────────────────────
function majPanierFlottant() {
  const items = Object.values(panier);
  const total = items.reduce((sum, i) => sum + i.prix * i.quantite, 0);
  const nombre = items.reduce((sum, i) => sum + i.quantite, 0);

  const flottant = document.getElementById('panierFlottant');
  document.getElementById('panierBadge').textContent = nombre;
  document.getElementById('panierMontant').textContent = formatPrix(total);

  flottant.classList.toggle('visible', nombre > 0);
}

// ── Ouvrir le panier ─────────────────────────────────────────────────
function ouvrirPanier() {
  const modal = document.getElementById('modalPanier');
  modal.classList.add('visible');
  afficherPanier();
}

// ── Fermer le panier ─────────────────────────────────────────────────
function fermerPanier() {
  document.getElementById('modalPanier').classList.remove('visible');
}

// ── Afficher le contenu du panier ────────────────────────────────────
function afficherPanier() {
  const liste = document.getElementById('panierListe');
  const items = Object.values(panier);

  if (items.length === 0) {
    liste.innerHTML = '<div class="panier-vide"><p>Votre panier est vide</p></div>';
    document.getElementById('panierTotal').style.display = 'none';
    document.getElementById('btnValider').style.display = 'none';
    return;
  }

  let html = '';
  items.forEach(item => {
    html += `
      <div class="panier-item">
        <div class="panier-item-info">
          <h4>${item.nom}</h4>
          <span>${item.quantite} x ${formatPrix(item.prix)}</span>
        </div>
        <div class="panier-item-prix">${formatPrix(item.prix * item.quantite)}</div>
      </div>`;
  });
  liste.innerHTML = html;

  const total = items.reduce((sum, i) => sum + i.prix * i.quantite, 0);
  document.getElementById('totalMontant').textContent = formatPrix(total);
  document.getElementById('panierTotal').style.display = 'flex';
  document.getElementById('btnValider').style.display = 'block';
}

// ── Valider la commande ──────────────────────────────────────────────
async function validerCommande() {
  const btn = document.getElementById('btnValider');
  btn.disabled = true;
  btn.textContent = 'Envoi en cours...';

  const items = Object.values(panier).map(i => ({
    id: i.id,
    nom: i.nom,
    prix: i.prix,
    quantite: i.quantite
  }));

  const body = modeEmporter
    ? { mode: 'emporter', client: clientNom, items }
    : { table: tableNum, items };

  try {
    const res = await fetch('/api/commande', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const data = await res.json();

    if (data.success) {
      fermerPanier();
      document.getElementById('numeroCommande').textContent = '#' + String(data.commande.id).padStart(3, '0');
      const lien = document.getElementById('lienSuivi');
      const suiviUrl = '/commande/' + data.commande.id + '?t=' + encodeURIComponent(data.commande.token);
      if (lien) lien.href = suiviUrl;

      if (modeEmporter) {
        document.getElementById('confirmDetail').innerHTML = 'Commande à emporter &mdash; <strong>' + escapeHtml(clientNom) + '</strong>';
      } else {
        document.getElementById('confirmDetail').textContent = 'Table ' + tableNum;
      }

      document.getElementById('confirmation').classList.add('visible');
      panier = {};
      majPanierFlottant();
    }
  } catch (err) {
    alert('Erreur lors de l\'envoi de la commande. Réessayez.');
  }

  btn.disabled = false;
  btn.textContent = 'Valider la commande';
}

// ── Retour à l'accueil (écran de bienvenue) ─────────────────────────
function retourAccueil() {
  // Cacher les overlays
  document.getElementById('confirmation').classList.remove('visible');
  document.getElementById('modalPanier').classList.remove('visible');
  
  // Masquer l'application et afficher l'écran de bienvenue
  document.getElementById('appClient').style.display = 'none';
  document.getElementById('welcomeScreen').style.display = 'flex';
  
  // Relancer le diaporama si nécessaire
  lancerDiaporama();
  
  // Reset scroll
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Nouvelle commande ────────────────────────────────────────────────
function nouvelleCommande() {
  document.getElementById('confirmation').classList.remove('visible');
  document.getElementById('appClient').style.display = 'block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
  afficherMenu();
}

// ── Utilitaires ──────────────────────────────────────────────────────
function formatPrix(prix) {
  return prix.toLocaleString('fr-FR') + ' F';
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ── Fermer modals au clic extérieur ──────────────────────────────────
document.getElementById('modalPanier').addEventListener('click', function(e) {
  if (e.target === this) fermerPanier();
});
