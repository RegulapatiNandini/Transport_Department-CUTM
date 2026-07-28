// QR Codes management (SRS FR-QR*). Search employees, then generate, view,
// download, print or revoke their signed attendance QR. All calls are
// user-authenticated through the shared api client.
import { api, qstr } from '../api.js';
import { h, clear, icons, toast, spinner, badge, fmtDateTime, confirmModal } from '../ui.js';

const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

export function qrCodesPage(container, ctx) {
  const state = { search: '', selected: null };

  container.appendChild(h('div', { class: 'page-head' }, [
    h('div', {}, [h('h2', {}, 'QR Codes'), h('div', { class: 'sub' }, 'Generate, print and revoke signed employee attendance QR codes')]),
  ]));

  const searchInput = h('input', { type: 'text', placeholder: 'Search employees by name, ID or department…' });
  searchInput.addEventListener('input', debounce(() => { state.search = searchInput.value.trim(); loadList(); }));
  const toolbar = h('div', { class: 'toolbar' }, [h('div', { class: 'search-box', style: 'flex:1' }, [h('i', { 'data-lucide': 'search' }), searchInput])]);
  container.appendChild(toolbar);

  const listHost = h('div', { class: 'qr-list card' }, [spinner()]);
  const detailHost = h('div', { class: 'qr-detail card' }, [h('div', { class: 'center-pad' }, 'Select an employee to manage their QR code')]);
  container.appendChild(h('div', { class: 'qr-grid' }, [listHost, detailHost]));
  icons();

  async function loadList() {
    clear(listHost); listHost.appendChild(spinner());
    try {
      const res = await api.get(`/employees${qstr({ search: state.search, limit: 50, sort: 'employeeId', order: 'asc' })}`);
      const rows = res.data || [];
      clear(listHost);
      if (!rows.length) { listHost.appendChild(h('div', { class: 'center-pad' }, 'No employees found')); return; }
      for (const e of rows) {
        const item = h('div', { class: `qr-emp${state.selected === e.employeeId ? ' active' : ''}`, onClick: () => selectEmployee(e.employeeId) }, [
          h('div', { class: 'qr-emp-avatar' }, (e.name || '?').slice(0, 1).toUpperCase()),
          h('div', { style: 'flex:1;min-width:0' }, [
            h('div', { class: 'qr-emp-name' }, e.name || e.employeeId),
            h('div', { class: 'muted', style: 'font-size:12px' }, `${e.employeeId}${e.department ? ' · ' + e.department : ''}`),
          ]),
          statusChip(e.status),
        ]);
        listHost.appendChild(item);
      }
      icons();
    } catch (err) {
      clear(listHost); listHost.appendChild(h('div', { class: 'center-pad' }, (err.data && err.data.error) || err.message));
    }
  }

  function statusChip(status) {
    const s = String(status || '').toLowerCase();
    return badge(status || '—', s === 'active' ? 'success' : s === 'suspended' ? 'danger' : 'neutral');
  }

  async function selectEmployee(employeeId) {
    state.selected = employeeId;
    listHost.querySelectorAll('.qr-emp').forEach((n) => n.classList.toggle('active', n.textContent.includes(employeeId)));
    clear(detailHost); detailHost.appendChild(spinner());
    try {
      const res = await api.get(`/transport/qr-codes/${encodeURIComponent(employeeId)}`);
      renderDetail(res.data);
    } catch (err) {
      clear(detailHost); detailHost.appendChild(h('div', { class: 'center-pad' }, (err.data && err.data.error) || err.message));
    }
  }

  function renderDetail(data) {
    clear(detailHost);
    const emp = data.employee || { employeeId: state.selected };
    const active = data.active;
    const image = data.image;

    const head = h('div', { class: 'qr-detail-head' }, [
      h('div', {}, [
        h('h3', { style: 'margin:0' }, emp.name || emp.employeeId),
        h('div', { class: 'muted', style: 'font-size:12px' }, `${emp.employeeId}${emp.department ? ' · ' + emp.department : ''}`),
      ]),
      statusChip(emp.status),
    ]);

    const imgBox = active && image
      ? h('div', { class: 'qr-image-box' }, [
          h('img', { src: image, alt: 'QR code', class: 'qr-image' }),
          h('div', { class: 'qr-meta' }, [
            h('div', {}, ['Status: ', badge(active.status, active.status === 'active' ? 'success' : 'danger')]),
            h('div', {}, ['Print: ', badge(active.printStatus || 'pending', active.printStatus === 'printed' ? 'info' : 'warning')]),
            h('div', { class: 'muted', style: 'font-size:12px' }, `Generated ${fmtDateTime(active.generatedAt)}`),
            h('div', { class: 'muted', style: 'font-size:12px;word-break:break-all' }, `Signature: ${active.signature}`),
          ]),
        ])
      : h('div', { class: 'qr-image-box empty' }, [h('i', { 'data-lucide': 'qr-code' }), h('div', { class: 'muted' }, 'No active QR code for this employee')]);

    const actions = h('div', { class: 'flex gap-8', style: 'flex-wrap:wrap;margin-top:14px' }, []);
    if (active && image) {
      actions.appendChild(h('button', { class: 'btn btn-sm', onClick: () => downloadPng(emp.employeeId) }, [h('i', { 'data-lucide': 'download' }), 'Download PNG']));
      actions.appendChild(h('button', { class: 'btn btn-sm', onClick: () => printQr(emp, image) }, [h('i', { 'data-lucide': 'printer' }), 'Print card']));
    }
    if (ctx.canWrite) {
      actions.appendChild(h('button', { class: 'btn btn-sm btn-primary', onClick: () => generate(emp.employeeId) }, [h('i', { 'data-lucide': 'refresh-cw' }), active ? 'Regenerate' : 'Generate QR']));
      if (active) actions.appendChild(h('button', { class: 'btn btn-sm btn-danger', onClick: () => revoke(emp.employeeId) }, [h('i', { 'data-lucide': 'ban' }), 'Revoke']));
    }

    detailHost.appendChild(head);
    detailHost.appendChild(imgBox);
    detailHost.appendChild(actions);

    const history = data.history || [];
    if (history.length) {
      detailHost.appendChild(h('div', { class: 'qr-history' }, [
        h('div', { class: 'muted', style: 'font-weight:600;margin:16px 0 6px' }, 'History'),
        ...history.slice(0, 8).map((q) => h('div', { class: 'qr-hist-row' }, [
          badge(q.status, q.status === 'active' ? 'success' : q.status === 'revoked' ? 'danger' : 'neutral'),
          h('span', { class: 'muted', style: 'font-size:12px' }, fmtDateTime(q.generatedAt)),
          h('span', { class: 'muted', style: 'font-size:12px;flex:1;text-align:right' }, q.code),
        ])),
      ]));
    }
    icons();
  }

  async function generate(employeeId) {
    try {
      await api.post(`/transport/qr-codes/${encodeURIComponent(employeeId)}/generate`, {});
      toast('success', 'QR generated');
      selectEmployee(employeeId);
    } catch (e) { toast('error', 'Generate failed', (e.data && e.data.error) || e.message); }
  }

  async function revoke(employeeId) {
    const okc = await confirmModal({ title: 'Revoke QR', message: 'Revoke this employee\'s active QR? Scans with it will be rejected immediately.' });
    if (!okc) return;
    try {
      await api.post(`/transport/qr-codes/${encodeURIComponent(employeeId)}/revoke`, { reason: 'revoked from admin console' });
      toast('success', 'QR revoked');
      selectEmployee(employeeId);
    } catch (e) { toast('error', 'Revoke failed', (e.data && e.data.error) || e.message); }
  }

  async function downloadPng(employeeId) {
    try {
      await api.download(`/transport/qr-codes/${encodeURIComponent(employeeId)}/image`, `QR-${employeeId}.png`);
      toast('success', 'PNG downloaded');
      selectEmployee(employeeId); // refresh print status
    } catch (e) { toast('error', 'Download failed', e.message); }
  }

  function printQr(emp, image) {
    const w = window.open('', '_blank', 'width=460,height=640');
    if (!w) return toast('warning', 'Pop-up blocked', 'Allow pop-ups to print the QR card.');
    w.document.write(`<!doctype html><html><head><title>QR ${emp.employeeId}</title>
      <style>body{font-family:system-ui,Segoe UI,sans-serif;text-align:center;padding:24px;color:#111}
      .card{border:2px solid #111;border-radius:14px;padding:22px;display:inline-block}
      img{width:300px;height:300px}h2{margin:6px 0 0}p{margin:2px 0;color:#444}</style></head>
      <body><div class="card"><img src="${image}"/><h2>${escapeHtml(emp.name || '')}</h2>
      <p>${escapeHtml(emp.employeeId || '')}</p><p>${escapeHtml(emp.department || '')}</p></div>
      <script>window.onload=function(){setTimeout(function(){window.print();},250);}<\/script></body></html>`);
    w.document.close();
  }

  function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  loadList();
}
