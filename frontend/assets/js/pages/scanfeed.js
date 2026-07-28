// Live Scan Feed (SRS FR-DB*). Streams boarding/alighting events over
// Socket.io in real time, on top of a live KPI strip from /transport/summary
// and the most recent persisted scans.
import { api, qstr } from '../api.js';
import { h, clear, icons, spinner, badge, fmtDateTime } from '../ui.js';

const KPIS = [
  { key: 'scansToday', label: 'Scans Today', icon: 'scan-line', tone: 'primary' },
  { key: 'flaggedToday', label: 'Flagged Today', icon: 'alert-triangle', tone: 'warning' },
  { key: 'activeQrs', label: 'Active QR Codes', icon: 'qr-code', tone: 'success' },
  { key: 'employees', label: 'Employees', icon: 'contact', tone: 'info' },
  { key: 'activeDevices', label: 'Active Devices', icon: 'smartphone', tone: 'info' },
  { key: 'routes', label: 'Routes', icon: 'route', tone: 'primary' },
];

export function scanFeedPage(container, ctx) {
  container.appendChild(h('div', { class: 'page-head' }, [
    h('div', {}, [h('h2', {}, 'Live Scan Feed'), h('div', { class: 'sub' }, 'Real-time boarding & alighting activity across all routes')]),
    h('div', { class: 'flex gap-8' }, [
      h('span', { class: 'status-pill online', id: 'feed-live' }, [h('span', { class: 'dot-i' }), 'Live']),
    ]),
  ]));

  const kpiHost = h('div', { class: 'grid kpi-grid', style: 'margin-bottom:16px' }, [spinner()]);
  const tableHost = h('div', { class: 'card' }, [h('div', { class: 'table-wrap' }, [spinner()])]);
  container.appendChild(kpiHost);
  container.appendChild(h('div', { class: 'modal-header', style: 'padding:0 2px 8px' }, [h('h3', {}, [h('i', { 'data-lucide': 'activity', style: 'vertical-align:-3px;margin-right:6px' }), 'Recent scans'])]));
  container.appendChild(tableHost);
  icons();

  const MAX_ROWS = 60;
  let tbody = null;

  async function loadKpis() {
    try {
      const res = await api.get('/transport/summary');
      const s = res.data || {};
      clear(kpiHost);
      for (const k of KPIS) {
        kpiHost.appendChild(h('div', { class: `card stat-card tone-${k.tone}` }, [
          h('div', { class: 'stat-icon' }, [h('i', { 'data-lucide': k.icon })]),
          h('div', {}, [h('div', { class: 'label' }, k.label), h('div', { class: 'value' }, String(s[k.key] ?? 0))]),
        ]));
      }
      icons();
    } catch (e) {
      clear(kpiHost); kpiHost.appendChild(h('div', { class: 'center-pad' }, (e.data && e.data.error) || e.message));
    }
  }

  function rowNode(r) {
    const valid = r.isValid !== false;
    const type = r.eventType || 'board';
    return h('tr', { class: `feed-row ${valid ? '' : 'flagged'}`, dataset: { id: r.eventId || r.id || '' } }, [
      h('td', {}, fmtDateTime(r.scannedAt)),
      h('td', {}, [h('strong', {}, r.employeeName || r.employeeId || '—'), h('div', { class: 'muted', style: 'font-size:11px' }, r.employeeId || '')]),
      h('td', {}, r.department || '—'),
      h('td', {}, r.routeNumber || r.routeCode || '—'),
      h('td', {}, r.stopName || '—'),
      h('td', {}, [badge(type, type === 'alight' ? 'info' : 'primary')]),
      h('td', {}, [badge(valid ? 'valid' : 'flagged', valid ? 'success' : 'warning')]),
      h('td', {}, [r.offlineBatch ? badge('offline', 'neutral') : badge('online', 'success')]),
    ]);
  }

  function prepend(r) {
    if (!tbody) return;
    const empty = tbody.querySelector('.empty-row');
    if (empty) empty.remove();
    const node = rowNode(r);
    node.classList.add('flash-in');
    tbody.insertBefore(node, tbody.firstChild);
    while (tbody.children.length > MAX_ROWS) tbody.removeChild(tbody.lastChild);
    icons();
  }

  async function loadRecent() {
    try {
      const res = await api.get(`/scan-events${qstr({ limit: 25, sort: 'scannedAt', order: 'desc' })}`);
      const rows = res.data || [];
      clear(tableHost);
      const thead = h('thead', {}, [h('tr', {}, ['Time', 'Employee', 'Department', 'Route', 'Stop', 'Type', 'Validity', 'Source'].map((t) => h('th', {}, t)))]);
      tbody = h('tbody', {}, rows.length ? rows.map(rowNode) : [h('tr', { class: 'empty-row' }, [h('td', { colspan: 8 }, 'No scans yet — waiting for live activity')])]);
      tableHost.appendChild(h('div', { class: 'table-wrap' }, [h('table', { class: 'table' }, [thead, tbody])]));
      icons();
    } catch (e) {
      clear(tableHost); tableHost.appendChild(h('div', { class: 'center-pad' }, (e.data && e.data.error) || e.message));
    }
  }

  // ---- realtime wiring ----
  const socket = ctx.socket;
  const onScan = (r) => { prepend(r); loadKpisDebounced(); };
  const onInvalid = (p) => {
    prepend({ scannedAt: p.at || new Date(), employeeName: p.employeeId, employeeId: p.employeeId, routeCode: p.routeCode, stopName: p.stopCode, eventType: 'board', isValid: false });
  };
  let kpiTimer = null;
  const loadKpisDebounced = () => { clearTimeout(kpiTimer); kpiTimer = setTimeout(loadKpis, 800); };
  if (socket) {
    socket.on('transport:scan', onScan);
    socket.on('transport:invalid', onInvalid);
  }

  loadKpis();
  loadRecent();

  return function cleanup() {
    clearTimeout(kpiTimer);
    if (socket) {
      socket.off('transport:scan', onScan);
      socket.off('transport:invalid', onInvalid);
    }
  };
}
