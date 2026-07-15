// Shared admin helpers
export function renderNav(active) {
  const links = [
    ['', 'Tableau de bord'],
    ['menu', 'Menu'],
    ['commandes', 'Commandes'],
    ['stats', 'Statistiques'],
    ['qrcodes', 'QR Codes'],
  ];
  const html = `
    <h1>Fast Food — Admin</h1>
    ${links.map(([k, l]) => `<a href="/admin${k ? '/' + k : ''}" class="${active === k ? 'active' : ''}">${l}</a>`).join('')}
    <span class="spacer"></span>
    <button id="btnLogout">Déconnexion</button>
  `;
  const nav = document.createElement('header');
  nav.className = 'admin-nav';
  nav.innerHTML = html;
  document.body.prepend(nav);
  document.getElementById('btnLogout').addEventListener('click', async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    location.href = '/admin/login';
  });
}

export async function api(path, opts = {}) {
  const res = await fetch('/api/admin' + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
  });
  if (res.status === 401) { location.href = '/admin/login'; throw new Error('auth'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.erreur || 'Erreur');
  return data;
}

export function fmtPrix(n) { return (n || 0).toLocaleString('fr-FR') + ' F'; }
export function escape(s) { const d = document.createElement('div'); d.textContent = s ?? ''; return d.innerHTML; }
