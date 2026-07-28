// App shell + client-side router. Boots auth, builds the sidebar/topbar,
// routes hash changes to pages, and wires notifications, theme, user menu and
// realtime updates.
import { api, getToken, setToken, setStoredUser } from './api.js';
import { NAV, RESOURCES, WRITE_ROLES } from './config.js';
import { h, clear, icons, toast, openModal, initials } from './ui.js';
import { resourcePage } from './resource.js';
import { renderLogin } from './pages/login.js';
import { dashboardPage } from './pages/dashboard.js';
import { reportsPage } from './pages/reports.js';
import { scannerPage } from './pages/scanner.js';
import { liveMapPage } from './pages/livemap.js';
import { scanFeedPage } from './pages/scanfeed.js';
import { qrCodesPage } from './pages/qrcodes.js';
import { devicesPage } from './pages/devices.js';
import { destroyAll } from './charts.js';

// Custom (non-CRUD) pages for the QR Attendance & Fleet module. Each render fn
// receives (container, ctx) and may return a cleanup function (e.g. to detach
// socket listeners, camera streams or map instances) run on navigation away.
const CUSTOM_PAGES = {
  scanner: { title: 'Scan Attendance', render: scannerPage },
  'live-map': { title: 'Live Map', render: liveMapPage },
  'scan-feed': { title: 'Live Scan Feed', render: scanFeedPage },
  'qr-codes': { title: 'QR Codes', render: qrCodesPage },
  devices: { title: 'Scanner Devices', render: devicesPage },
};
let pageCleanup = null;

const root = document.getElementById('root');
let user = null;
let socket = null;
let page = null; // content host

// ---- theme ----
const THEME_KEY = 'erp_theme';
(function initTheme() {
  const t = localStorage.getItem(THEME_KEY) || 'light';
  document.documentElement.setAttribute('data-theme', t);
})();
function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
  route(); // re-render so charts pick up the new palette
}

const canWrite = () => WRITE_ROLES.includes(user.role);
const isAdmin = () => user.role === 'Super Admin';

// ---- boot ----
async function boot() {
  if (!getToken()) return showLogin();
  try {
    const me = await api.get('/auth/me');
    user = me.data;
    setStoredUser(user);
    renderApp();
  } catch (_) {
    setToken(null);
    setStoredUser(null);
    showLogin();
  }
}

function showLogin() {
  destroyAll();
  if (socket) { try { socket.disconnect(); } catch (_) {} socket = null; }
  renderLogin(root, (u) => { user = u; renderApp(); });
}

window.addEventListener('auth:expired', () => {
  toast('warning', 'Session expired', 'Please sign in again.');
  showLogin();
});

// ---- shell ----
function navItems() {
  return NAV.map((grp) => {
    const items = grp.items.filter((it) => !it.adminOnly || isAdmin());
    if (!items.length) return null;
    return h('div', {}, [
      h('div', { class: 'nav-group-label' }, grp.group),
      ...items.map((it) =>
        h('a', { class: 'nav-item', href: `#/${it.key}`, dataset: { key: it.key } }, [
          h('i', { 'data-lucide': it.icon }),
          h('span', { style: 'flex:1' }, it.label),
          it.key === 'notifications' ? h('span', { class: 'badge-count', dataset: { role: 'notif-badge' }, style: 'display:none' }, '0') : null,
        ])
      ),
    ]);
  }).filter(Boolean);
}

function renderApp() {
  root.setAttribute('data-view', 'app');

  const sidebar = h('aside', { class: 'sidebar', id: 'sidebar' }, [
    h('div', { class: 'brand' }, [
      h('span', { class: 'logo-badge', style: 'overflow:hidden;padding:0' }, [
        h('img', { src: '/public/assets/logo-dashboard.png', alt: 'CUTM', style: 'width:100%;height:100%;object-fit:cover' }),
      ]),
      h('span', {}, 'CUTM Transport'),
    ]),
    ...navItems(),
    h('div', { class: 'sidebar-footer' }, [
      h('div', { class: 'nav-item', style: 'cursor:default' }, [h('i', { 'data-lucide': 'graduation-cap' }), h('span', { style: 'font-size:12px' }, 'Centurion University · ERP')]),
    ]),
  ]);

  const backdrop = h('div', { class: 'sidebar-backdrop', onClick: () => sidebar.classList.remove('open') });

  const pageTitle = h('div', { class: 'page-title' }, 'Dashboard');
  const breadcrumb = h('div', { class: 'breadcrumb' }, 'Home / Dashboard');

  // notifications
  const notifDot = h('span', { class: 'dot', style: 'display:none' });
  const notifBtn = h('button', { class: 'icon-btn', title: 'Notifications' }, [h('i', { 'data-lucide': 'bell' }), notifDot]);
  const notifMenu = h('div', { class: 'dropdown-menu', style: 'width:340px;max-height:440px;overflow:auto' });
  const notifDropdown = h('div', { class: 'dropdown' }, [notifBtn, notifMenu]);

  // user menu
  const userMenu = h('div', { class: 'dropdown-menu' }, [
    h('button', { onClick: changePassword }, [h('i', { 'data-lucide': 'key-round' }), 'Change password']),
    h('div', { class: 'menu-sep' }),
    h('button', { onClick: logout }, [h('i', { 'data-lucide': 'log-out' }), 'Sign out']),
  ]);
  const userChip = h('div', { class: 'user-chip' }, [
    user.picture ? h('img', { class: 'avatar', src: user.picture, alt: '' }) : h('div', { class: 'avatar' }, initials(user.name)),
    h('div', { class: 'u-meta' }, [h('div', { class: 'u-name' }, user.name), h('div', { class: 'u-role' }, user.role)]),
    h('i', { 'data-lucide': 'chevron-down', style: 'width:15px' }),
  ]);
  const userDropdown = h('div', { class: 'dropdown' }, [userChip, userMenu]);

  const themeBtn = h('button', { class: 'icon-btn', title: 'Toggle theme', onClick: toggleTheme }, [
    h('i', { 'data-lucide': document.documentElement.getAttribute('data-theme') === 'dark' ? 'sun' : 'moon' }),
  ]);
  const hamburger = h('button', { class: 'icon-btn hamburger', onClick: () => { sidebar.classList.toggle('open'); backdrop.classList.toggle('show'); } }, [h('i', { 'data-lucide': 'menu' })]);

  const topbar = h('header', { class: 'topbar' }, [
    hamburger,
    h('div', {}, [pageTitle, breadcrumb]),
    h('div', { class: 'topbar-spacer' }),
    themeBtn,
    notifDropdown,
    userDropdown,
  ]);

  page = h('div', { class: 'content', id: 'page' });
  const main = h('main', { class: 'main' }, [topbar, page]);

  root.innerHTML = '';
  root.appendChild(h('div', { class: 'app-shell' }, [sidebar, main]));
  root.appendChild(backdrop);
  icons();

  // dropdown toggles
  wireDropdown(notifBtn, notifMenu, loadNotifDropdown);
  wireDropdown(userChip, userMenu);

  connectSocket();
  refreshNotifCount();

  window.removeEventListener('hashchange', route);
  window.addEventListener('hashchange', route);
  route();

  // expose for header updates
  renderApp._pageTitle = pageTitle;
  renderApp._breadcrumb = breadcrumb;
  renderApp._sidebar = sidebar;
  renderApp._backdrop = backdrop;
  renderApp._notifDot = notifDot;
  renderApp._notifMenu = notifMenu;
}

function wireDropdown(trigger, menu, onOpen) {
  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = menu.classList.contains('open');
    document.querySelectorAll('.dropdown-menu.open').forEach((m) => m.classList.remove('open'));
    if (!open) { menu.classList.add('open'); if (onOpen) onOpen(); }
  });
}
document.addEventListener('click', () => document.querySelectorAll('.dropdown-menu.open').forEach((m) => m.classList.remove('open')));

// ---- router ----
function currentKey() {
  const raw = (location.hash || '#/dashboard').replace(/^#\/?/, '');
  const key = raw.split('?')[0] || 'dashboard';
  if (key === 'dashboard' || key === 'reports' || RESOURCES[key] || CUSTOM_PAGES[key]) return key;
  return 'dashboard';
}

function labelFor(key) {
  if (key === 'dashboard') return 'Dashboard';
  if (key === 'reports') return 'Reports';
  if (CUSTOM_PAGES[key]) return CUSTOM_PAGES[key].title;
  return (RESOURCES[key] && RESOURCES[key].title) || key;
}

function route() {
  const key = currentKey();
  // guard admin-only routes
  const navItem = NAV.flatMap((g) => g.items).find((i) => i.key === key);
  if (navItem && navItem.adminOnly && !isAdmin()) { location.hash = '#/dashboard'; return; }

  // Tear down the previously rendered custom page (sockets/camera/map), if any.
  if (pageCleanup) { try { pageCleanup(); } catch (_) {} pageCleanup = null; }

  destroyAll();
  const label = labelFor(key);
  if (renderApp._pageTitle) renderApp._pageTitle.textContent = label;
  if (renderApp._breadcrumb) renderApp._breadcrumb.textContent = `Home / ${label}`;
  document.querySelectorAll('.nav-item').forEach((n) => n.classList.toggle('active', n.dataset.key === key));
  if (renderApp._sidebar) renderApp._sidebar.classList.remove('open');
  if (renderApp._backdrop) renderApp._backdrop.classList.remove('show');

  clear(page);
  const ctx = { user, canWrite: canWrite(), isAdmin: isAdmin(), socket };
  if (key === 'dashboard') dashboardPage(page, ctx);
  else if (key === 'reports') reportsPage(page, ctx);
  else if (CUSTOM_PAGES[key]) {
    const maybeCleanup = CUSTOM_PAGES[key].render(page, ctx);
    if (typeof maybeCleanup === 'function') pageCleanup = maybeCleanup;
  } else resourcePage(page, key, ctx);
}

// ---- notifications ----
async function refreshNotifCount() {
  try {
    const res = await api.get('/notifications/unread-count');
    const count = res.data.count || 0;
    const badge = document.querySelector('[data-role="notif-badge"]');
    if (badge) { badge.textContent = String(count); badge.style.display = count ? '' : 'none'; }
    if (renderApp._notifDot) renderApp._notifDot.style.display = count ? '' : 'none';
  } catch (_) {}
}

async function loadNotifDropdown() {
  const menu = renderApp._notifMenu;
  clear(menu);
  menu.appendChild(h('div', { style: 'padding:10px 12px;display:flex;justify-content:space-between;align-items:center' }, [
    h('strong', {}, 'Notifications'),
    h('button', { class: 'link-btn', onClick: async (e) => { e.stopPropagation(); await api.patch('/notifications/read-all'); refreshNotifCount(); loadNotifDropdown(); } }, 'Mark all read'),
  ]));
  try {
    const res = await api.get('/notifications?limit=8&sort=date&order=desc');
    const list = res.data || [];
    if (!list.length) menu.appendChild(h('div', { class: 'center-pad', style: 'padding:20px' }, 'No notifications'));
    for (const n of list) {
      menu.appendChild(h('div', { class: `alert-item sev-${n.severity || 'info'}`, style: 'padding:10px 12px;cursor:pointer', onClick: async () => { if (!n.read) { await api.patch(`/notifications/${n.id}/read`); refreshNotifCount(); } location.hash = '#/notifications'; } }, [
        h('div', { class: 'a-icon', style: 'width:30px;height:30px' }, [h('i', { 'data-lucide': n.read ? 'check' : 'bell' })]),
        h('div', { style: 'flex:1' }, [h('div', { class: 'a-title', style: 'font-size:12.5px' }, n.title), h('div', { class: 'a-msg' }, n.message)]),
      ]));
    }
    menu.appendChild(h('div', { class: 'menu-sep' }));
    menu.appendChild(h('button', { style: 'width:100%;justify-content:center', class: 'btn btn-ghost btn-sm', onClick: () => { location.hash = '#/notifications'; } }, 'View all'));
    icons();
  } catch (_) {}
}

// ---- realtime ----
function connectSocket() {
  if (!window.io || socket) return;
  try {
    socket = window.io();
    socket.on('notifications:synced', refreshNotifCount);
    socket.on('connect_error', () => {});
  } catch (_) {}
}

// ---- account ----
function changePassword() {
  const cur = h('input', { type: 'password', placeholder: 'Current password' });
  const nw = h('input', { type: 'password', placeholder: 'New password (min 6 chars)' });
  const cf = h('input', { type: 'password', placeholder: 'Confirm new password' });
  const saveBtn = h('button', { class: 'btn btn-primary' }, 'Update');
  const cancel = h('button', { class: 'btn btn-ghost' }, 'Cancel');
  const { close } = openModal({
    title: 'Change password',
    size: 'modal-sm',
    body: h('div', {}, [
      h('div', { class: 'field' }, [h('label', {}, 'Current password'), cur]),
      h('div', { class: 'field' }, [h('label', {}, 'New password'), nw]),
      h('div', { class: 'field' }, [h('label', {}, 'Confirm password'), cf]),
    ]),
    footer: [cancel, saveBtn],
  });
  cancel.addEventListener('click', close);
  saveBtn.addEventListener('click', async () => {
    if (nw.value.length < 6) return toast('warning', 'Too short', 'Password must be at least 6 characters.');
    if (nw.value !== cf.value) return toast('warning', 'Mismatch', 'Passwords do not match.');
    try {
      await api.post('/auth/change-password', { currentPassword: cur.value, newPassword: nw.value });
      close();
      toast('success', 'Password updated');
    } catch (e) {
      toast('error', 'Failed', (e.data && e.data.error) || e.message);
    }
  });
}

async function logout() {
  try { await api.post('/auth/logout'); } catch (_) {}
  setToken(null);
  setStoredUser(null);
  toast('info', 'Signed out');
  showLogin();
}

// Boot once all deferred libraries (Chart, lucide, socket.io) are ready.
if (document.readyState === 'complete') boot();
else window.addEventListener('load', boot);
