const socket = io();
let commandes = [];
let filtre = 'all';

const STATUT_CLASS = {
  nouvelle: 'nouvelle',
  en_preparation: 'en_preparation',
  prete: 'prete',
  terminee: 'terminee',
  remise: 'remise',
};

async function chargerCommandes() {
  const res = await fetch('/api/commandes');
  commandes = await res.json();
  afficherCommandes();
}

socket.on('nouvelle-commande', (commande) => {
  commandes.unshift(commande);
  afficherCommandes();
  jouerSon(commande.mode);
  notifier(commande);
});

socket.on('maj-commande', (c) => {
  const idx = commandes.findIndex((x) => x.id === c.id);
  if (idx !== -1) {
    if (c.statut === 'terminee' || c.statut === 'remise') commandes.splice(idx, 1);
    else commandes[idx] = c;
  }
  afficherCommandes();
});

function afficherCommandes() {
  const grid = document.getElementById('commandesGrid');
  const aucune = document.getElementById('aucuneCommande');

  const nSp = commandes.filter((c) => c.mode === 'sur_place').length;
  const nEm = commandes.filter((c) => c.mode === 'emporter').length;
  document.getElementById('cAll').textContent = commandes.length;
  document.getElementById('cSp').textContent = nSp;
  document.getElementById('cEm').textContent = nEm;

  const visibles = commandes.filter((c) => filtre === 'all' || c.mode === filtre);

  if (visibles.length === 0) {
    grid.innerHTML = '';
    aucune.style.display = 'block';
    return;
  }
  aucune.style.display = 'none';
  grid.innerHTML = visibles.map(creerCarte).join('');
}

function creerCarte(c) {
  const statutClass = STATUT_CLASS[c.statut] || 'nouvelle';
  const modeClass = c.mode === 'emporter' ? 'mode-emporter' : 'mode-sur_place';
  const icon = c.mode === 'emporter' ? '🛍️' : '🍽️';

  const badge = c.mode === 'emporter'
    ? `<span class="commande-table emporter-badge">${icon} EMPORTER</span>`
    : `<span class="commande-table">${icon} Table ${c.table}</span>`;

  const nomClient = c.mode === 'emporter' && c.client
    ? `<div class="commande-client-nom">${escapeHtml(c.client)}</div>`
    : '';

  // Flux statuts : emporter termine par "remise", sur_place par "terminee"
  let boutons = '';
  if (c.statut === 'nouvelle') {
    boutons = `<button class="btn-statut btn-en-cours" onclick="changerStatut(${c.id}, 'en_preparation')">Prendre en charge</button>`;
  } else if (c.statut === 'en_preparation') {
    boutons = `<button class="btn-statut btn-prete" onclick="changerStatut(${c.id}, 'prete')">Commande prête</button>`;
  } else if (c.statut === 'prete') {
    if (c.mode === 'emporter') {
      boutons = `<button class="btn-statut btn-remise" onclick="changerStatut(${c.id}, 'remise')">Remise au client</button>`;
    } else {
      boutons = `<button class="btn-statut btn-terminee" onclick="changerStatut(${c.id}, 'terminee')">Servie / Terminée</button>`;
    }
  }

  const itemsHtml = c.items.map((i) => `
    <li>
      <span>${i.quantite}x ${escapeHtml(i.nom)}${i.notes ? ` <em style="color:#888">(${escapeHtml(i.notes)})</em>` : ''}</span>
      <span>${(i.prix * i.quantite).toLocaleString('fr-FR')} F</span>
    </li>`).join('');

  return `
    <div class="commande-card ${statutClass} ${modeClass}">
      <div class="commande-top">
        <div>
          <div class="commande-numero">#${String(c.id).padStart(3, '0')}</div>
          <div class="commande-date">${escapeHtml(c.date)}</div>
        </div>
        ${badge}
      </div>
      ${nomClient}
      <ul class="commande-items">${itemsHtml}</ul>
      <div class="commande-total">Total : ${c.total.toLocaleString('fr-FR')} F</div>
      <div class="commande-actions">${boutons}</div>
    </div>`;
}

async function changerStatut(id, statut) {
  await fetch(`/api/commande/${id}/statut`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ statut }),
  });
}
window.changerStatut = changerStatut;

document.getElementById('filters').addEventListener('click', async (e) => {
  const btn = e.target.closest('button'); if (!btn) return;
  const f = btn.dataset.f;
  if (f === 'logout') {
    await fetch('/api/cuisine/logout', { method: 'POST' });
    location.href = '/cuisine/login';
    return;
  }
  filtre = f;
  document.querySelectorAll('#filters button[data-f]').forEach((b) => b.classList.toggle('active', b.dataset.f === f));
  afficherCommandes();
});

function jouerSon(mode) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    // Emporter = double bip plus aigu, sur place = bip simple
    osc.type = 'sine';
    if (mode === 'emporter') {
      osc.frequency.setValueAtTime(1000, ctx.currentTime);
      osc.frequency.setValueAtTime(1200, ctx.currentTime + 0.15);
    } else {
      osc.frequency.value = 800;
    }
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
  } catch (e) {}
}

function notifier(c) {
  if ('Notification' in window && Notification.permission === 'granted') {
    const lieu = c.mode === 'emporter' ? `Emporter — ${c.client}` : `Table ${c.table}`;
    new Notification('Nouvelle commande #' + String(c.id).padStart(3, '0'), {
      body: `${lieu} — ${c.total.toLocaleString('fr-FR')} F`,
      icon: '/img/Logo.jpeg',
    });
  }
}

function escapeHtml(str) {
  if (str == null) return '';
  const d = document.createElement('div');
  d.textContent = String(str);
  return d.innerHTML;
}

if ('Notification' in window && Notification.permission === 'default') {
  Notification.requestPermission();
}

chargerCommandes();
socket.on('connect', chargerCommandes);
