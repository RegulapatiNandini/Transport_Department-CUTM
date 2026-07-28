// Scanner Devices management (SRS FR-DV* / SDD §6.2). Register scanner devices,
// reveal the plaintext API key exactly once, regenerate keys and deactivate.
import { api, qstr } from '../api.js';
import { h, clear, icons, toast, spinner, badge, fmtDateTime, openModal, confirmModal } from '../ui.js';

export function devicesPage(container, ctx) {
  container.appendChild(h('div', { class: 'page-head' }, [
    h('div', {}, [h('h2', {}, 'Scanner Devices'), h('div', { class: 'sub' }, 'Register and manage devices that submit attendance scans')]),
    h('div', { class: 'flex gap-8' }, [
      ctx.canWrite ? h('button', { class: 'btn btn-primary', onClick: openRegister }, [h('i', { 'data-lucide': 'plus' }), 'Register device']) : null,
    ]),
  ]));

  const tableHost = h('div', { class: 'card' }, [h('div', { class: 'table-wrap' }, [spinner()])]);
  container.appendChild(tableHost);
  icons();

  async function load() {
    clear(tableHost); tableHost.appendChild(h('div', { class: 'table-wrap' }, [spinner()]));
    try {
      const res = await api.get(`/transport/devices${qstr({ limit: 100, sort: 'code', order: 'asc' })}`);
      const rows = res.data || [];
      clear(tableHost);
      const thead = h('thead', {}, [h('tr', {}, ['Device ID', 'Name', 'Route', 'Platform', 'Key', 'Last seen', 'Status', 'Actions'].map((t, i) => h('th', { style: i === 7 ? 'text-align:right' : null }, t)))]);
      const body = rows.length
        ? rows.map((d) => h('tr', {}, [
            h('td', {}, [h('strong', {}, d.code)]),
            h('td', {}, d.deviceName || '—'),
            h('td', {}, d.assignedRouteCode || '—'),
            h('td', {}, [badge(d.platform || 'web', 'neutral')]),
            h('td', {}, d.apiKeyLast4 ? h('span', { class: 'mono' }, '····' + d.apiKeyLast4) : '—'),
            h('td', {}, d.lastSeenAt ? fmtDateTime(d.lastSeenAt) : 'never'),
            h('td', {}, [badge(d.isActive ? 'active' : 'inactive', d.isActive ? 'success' : 'neutral')]),
            h('td', {}, [h('div', { class: 'row-actions', style: 'justify-content:flex-end' }, ctx.canWrite ? [
              h('button', { class: 'act-btn', title: 'Regenerate key', onClick: () => regenerate(d) }, [h('i', { 'data-lucide': 'key-round' })]),
              d.isActive ? h('button', { class: 'act-btn danger', title: 'Deactivate', onClick: () => deactivate(d) }, [h('i', { 'data-lucide': 'power' })]) : null,
            ] : [h('span', { class: 'muted', style: 'font-size:12px' }, 'view only')])]),
          ]))
        : [h('tr', { class: 'empty-row' }, [h('td', { colspan: 8 }, 'No devices registered yet')])];
      tableHost.appendChild(h('div', { class: 'table-wrap' }, [h('table', { class: 'table' }, [thead, h('tbody', {}, body)])]));
      icons();
    } catch (e) {
      clear(tableHost); tableHost.appendChild(h('div', { class: 'center-pad' }, (e.data && e.data.error) || e.message));
    }
  }

  async function openRegister() {
    let routes = [];
    try { const r = await api.get('/routes?limit=0&sort=routeNumber&order=asc'); routes = r.data || []; } catch (_) {}
    const nameInput = h('input', { type: 'text', placeholder: 'e.g. Bus 3A scanner', id: 'dv_name' });
    const routeSel = h('select', { id: 'dv_route' }, [h('option', { value: '' }, 'No route (any)'), ...routes.map((r) => h('option', { value: r.code }, `${r.routeNumber || r.code} — ${r.routeName || r.destination || ''}`))]);
    const platSel = h('select', { id: 'dv_plat' }, ['web', 'android', 'ios'].map((p) => h('option', { value: p }, p)));
    const grid = h('div', { class: 'form-grid' }, [
      h('div', { class: 'field full' }, [h('label', {}, 'Device name'), nameInput]),
      h('div', { class: 'field' }, [h('label', {}, 'Assigned route'), routeSel]),
      h('div', { class: 'field' }, [h('label', {}, 'Platform'), platSel]),
    ]);
    const saveBtn = h('button', { class: 'btn btn-primary' }, [h('i', { 'data-lucide': 'plus' }), 'Register']);
    const cancelBtn = h('button', { class: 'btn btn-ghost' }, 'Cancel');
    const { close } = openModal({ title: 'Register scanner device', size: 'modal-lg', body: grid, footer: [cancelBtn, saveBtn] });
    cancelBtn.addEventListener('click', close);
    icons();
    saveBtn.addEventListener('click', async () => {
      saveBtn.disabled = true;
      try {
        const res = await api.post('/transport/devices', { deviceName: nameInput.value.trim() || 'Scanner device', assignedRouteCode: routeSel.value, platform: platSel.value });
        close();
        showKeyOnce(res.data, true);
        load();
      } catch (e) {
        saveBtn.disabled = false;
        toast('error', 'Register failed', (e.data && e.data.error) || e.message);
      }
    });
  }

  async function regenerate(d) {
    const okc = await confirmModal({ title: 'Regenerate API key', message: `Issue a new API key for ${d.code}? The current key stops working immediately.` });
    if (!okc) return;
    try {
      const res = await api.post(`/transport/devices/${encodeURIComponent(d.code)}/regenerate-key`, {});
      showKeyOnce(res.data, false);
      load();
    } catch (e) { toast('error', 'Regenerate failed', (e.data && e.data.error) || e.message); }
  }

  async function deactivate(d) {
    const okc = await confirmModal({ title: 'Deactivate device', message: `Deactivate ${d.code}? It will no longer be able to submit scans.` });
    if (!okc) return;
    try {
      await api.del(`/transport/devices/${encodeURIComponent(d.code)}`);
      toast('success', 'Device deactivated');
      load();
    } catch (e) { toast('error', 'Deactivate failed', (e.data && e.data.error) || e.message); }
  }

  // Reveal the plaintext API key exactly once (never retrievable again).
  function showKeyOnce(device, isNew) {
    const key = device.apiKey || device.apiKeyOnce;
    const keyField = h('input', { type: 'text', readonly: 'true', value: key, class: 'mono', style: 'font-size:15px' });
    const copyBtn = h('button', { class: 'btn btn-sm' }, [h('i', { 'data-lucide': 'copy' }), 'Copy']);
    copyBtn.addEventListener('click', async () => { try { await navigator.clipboard.writeText(key); toast('success', 'Copied'); } catch { keyField.select(); document.execCommand('copy'); toast('success', 'Copied'); } });
    const closeBtn = h('button', { class: 'btn btn-primary' }, 'Done');
    const { close } = openModal({
      title: isNew ? 'Device registered' : 'New API key issued',
      size: 'modal-sm',
      body: h('div', {}, [
        h('div', { class: 'callout warn' }, [h('i', { 'data-lucide': 'alert-triangle' }), h('div', {}, 'Copy this API key now — for security it is shown only once and cannot be retrieved later.')]),
        h('div', { class: 'field', style: 'margin-top:10px' }, [h('label', {}, `Device ID: ${device.code}`), h('div', { class: 'flex gap-8' }, [keyField, copyBtn])]),
        h('div', { class: 'muted', style: 'font-size:12px;margin-top:8px' }, 'Enter the Device ID and this key on the Scan Attendance page to pair the device.'),
      ]),
      footer: [closeBtn],
    });
    closeBtn.addEventListener('click', close);
    icons();
  }

  load();
}
