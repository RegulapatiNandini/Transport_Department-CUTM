// UI toolkit: DOM builder, formatters, status badges, toasts and modals.
// Everything targets the existing enterprise theme in styles.css.

// ---- DOM builder ----------------------------------------------------------
export function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else el.setAttribute(k, v);
  }
  const kids = Array.isArray(children) ? children : [children];
  for (const c of kids) {
    if (c === null || c === undefined || c === false) continue;
    el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
  }
  return el;
}

export const clear = (node) => { while (node && node.firstChild) node.removeChild(node.firstChild); };

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---- Formatters -----------------------------------------------------------
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDate(v) {
  if (!v) return '—';
  const s = String(v).slice(0, 10);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return String(v);
  return `${+m[3]} ${MON[+m[2] - 1]} ${m[1]}`;
}

export function fmtDateTime(v) {
  if (!v) return '—';
  const d = new Date(v);
  if (isNaN(d)) return String(v);
  return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function money(n) {
  const num = Number(n || 0);
  return '₹' + num.toLocaleString('en-IN');
}

export function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

export function daysUntil(dateStr) {
  const s = String(dateStr || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const target = new Date(s + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target - today) / 86400000);
}

// Expiry badge from a date string.
export function expiryBadge(dateStr) {
  const d = daysUntil(dateStr);
  if (d === null) return badge('—', 'neutral');
  if (d < 0) return badge(`Expired ${Math.abs(d)}d`, 'danger');
  if (d <= 7) return badge(`${d}d left`, 'danger');
  if (d <= 30) return badge(`${d}d left`, 'warning');
  return badge(fmtDate(dateStr), 'success');
}

const STATUS_MAP = {
  active: 'success', 'on duty': 'success', valid: 'success', paid: 'success', completed: 'success', present: 'success', running: 'info',
  available: 'info', scheduled: 'info',
  'under maintenance': 'warning', pending: 'warning', partial: 'warning', 'on leave': 'warning',
  breakdown: 'danger', inactive: 'neutral', suspended: 'danger', cancelled: 'danger', absent: 'danger',
};

export function statusBadge(status) {
  const cls = STATUS_MAP[String(status || '').toLowerCase()] || 'neutral';
  return badge(status || '—', cls);
}

export function badge(text, cls = 'neutral') {
  return h('span', { class: `badge badge-${cls}` }, [h('span', { class: 'dot-i' }), String(text)]);
}

export function icons() {
  if (window.lucide && window.lucide.createIcons) window.lucide.createIcons();
}

export function spinner() {
  return h('div', { class: 'spinner' });
}

// ---- Toasts ---------------------------------------------------------------
export function toast(type, title, msg = '') {
  const root = document.getElementById('toast-root');
  const iconName = { success: 'check-circle', error: 'x-circle', warning: 'alert-triangle', info: 'info' }[type] || 'info';
  const t = h('div', { class: `toast ${type}` }, [
    h('i', { class: 't-icon', 'data-lucide': iconName }),
    h('div', {}, [h('div', { class: 't-title' }, title), msg ? h('div', { class: 't-msg' }, msg) : null]),
  ]);
  root.appendChild(t);
  icons();
  setTimeout(() => {
    t.style.transition = 'opacity .3s, transform .3s';
    t.style.opacity = '0';
    t.style.transform = 'translateX(30px)';
    setTimeout(() => t.remove(), 320);
  }, 3600);
}

// ---- Modals ---------------------------------------------------------------
export function openModal({ title, body, footer, size = '' }) {
  const root = document.getElementById('modal-root');
  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };

  const modal = h('div', { class: `modal ${size}` }, [
    h('div', { class: 'modal-header' }, [
      h('h3', {}, title),
      h('button', { class: 'icon-btn', onClick: close, 'aria-label': 'Close' }, [h('i', { 'data-lucide': 'x' })]),
    ]),
    h('div', { class: 'modal-body' }, body),
    footer ? h('div', { class: 'modal-footer' }, footer) : null,
  ]);
  const overlay = h('div', { class: 'modal-overlay', onClick: (e) => { if (e.target === overlay) close(); } }, [modal]);
  root.appendChild(overlay);
  document.addEventListener('keydown', onKey);
  icons();
  return { overlay, modal, close };
}

export function confirmModal({ title = 'Confirm', message = 'Are you sure?', confirmText = 'Confirm', danger = true }) {
  return new Promise((resolve) => {
    const cancelBtn = h('button', { class: 'btn btn-ghost' }, 'Cancel');
    const okBtn = h('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}` }, confirmText);
    const { close } = openModal({
      title,
      size: 'modal-sm',
      body: h('p', { class: 'muted', style: 'margin:0' }, message),
      footer: [cancelBtn, okBtn],
    });
    cancelBtn.addEventListener('click', () => { close(); resolve(false); });
    okBtn.addEventListener('click', () => { close(); resolve(true); });
  });
}
