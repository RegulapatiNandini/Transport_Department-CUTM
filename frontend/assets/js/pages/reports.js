// Reports: choose a report type, preview it live, and export to CSV/Excel/PDF.
import { api } from '../api.js';
import { h, clear, icons, spinner, toast, money, fmtDate } from '../ui.js';
import { buildTable } from '../table.js';

export async function reportsPage(container, ctx) {
  container.appendChild(h('div', { class: 'page-head' }, [
    h('div', {}, [h('h2', {}, 'Reports & Exports'), h('div', { class: 'sub' }, 'Generate and download transport reports')]),
  ]));

  let types = [];
  try {
    const res = await api.get('/reports');
    types = res.data || [];
  } catch (e) {
    container.appendChild(h('div', { class: 'center-pad' }, e.message));
    return;
  }

  let current = types[0] ? types[0].key : null;

  const seg = h('div', { class: 'seg' }, types.map((t) =>
    h('button', { class: current === t.key ? 'active' : '', dataset: { key: t.key }, onClick: () => select(t.key) }, t.title.replace(' Report', ''))
  ));

  const exportBtns = h('div', { class: 'flex gap-8' }, [
    h('button', { class: 'btn btn-sm', onClick: () => download('csv') }, [h('i', { 'data-lucide': 'file-text' }), 'CSV']),
    h('button', { class: 'btn btn-sm', onClick: () => download('xlsx') }, [h('i', { 'data-lucide': 'file-spreadsheet' }), 'Excel']),
    h('button', { class: 'btn btn-sm', onClick: () => download('pdf') }, [h('i', { 'data-lucide': 'file-down' }), 'PDF']),
  ]);

  const toolbar = h('div', { class: 'toolbar' }, [seg, h('div', { class: 'spacer' }), exportBtns]);
  const summaryHost = h('div', { style: 'margin-bottom:14px' });
  const tableHost = h('div', {}, [spinner()]);

  container.appendChild(toolbar);
  container.appendChild(summaryHost);
  container.appendChild(tableHost);
  icons();

  function select(key) {
    current = key;
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.key === key));
    load();
  }

  async function download(format) {
    if (!current) return;
    try {
      await api.download(`/reports/${current}?format=${format}`, `${current}-report.${format === 'xlsx' ? 'xlsx' : format}`);
      toast('success', `${format.toUpperCase()} downloaded`);
    } catch (e) {
      toast('error', 'Export failed', e.message);
    }
  }

  async function load() {
    clear(tableHost); tableHost.appendChild(spinner());
    clear(summaryHost);
    try {
      const res = await api.get(`/reports/${current}?format=json`);
      const rep = res.data;
      const cols = rep.columns.map((c) => ({ key: c.key, label: c.label, type: c.money ? 'money' : /date|expiry|next/i.test(c.label) ? 'date' : 'text' }));

      // Summary chips
      const chips = [h('div', { class: 'card stat-card tone-primary', style: 'min-width:180px' }, [
        h('div', { class: 'stat-icon' }, [h('i', { 'data-lucide': 'list' })]),
        h('div', {}, [h('div', { class: 'label' }, 'Records'), h('div', { class: 'value' }, String(rep.count))]),
      ])];
      for (const [k, v] of Object.entries(rep.summary || {})) {
        const col = rep.columns.find((c) => c.key === k);
        chips.push(h('div', { class: 'card stat-card tone-success', style: 'min-width:180px' }, [
          h('div', { class: 'stat-icon' }, [h('i', { 'data-lucide': 'indian-rupee' })]),
          h('div', {}, [h('div', { class: 'label' }, `Total ${col ? col.label : k}`), h('div', { class: 'value' }, money(v))]),
        ]));
      }
      summaryHost.appendChild(h('div', { class: 'grid', style: 'grid-template-columns:repeat(auto-fill,minmax(180px,1fr))' }, chips));

      clear(tableHost);
      tableHost.appendChild(buildTable(cols, rep.rows));
      icons();
    } catch (e) {
      clear(tableHost);
      tableHost.appendChild(h('div', { class: 'center-pad' }, (e.data && e.data.error) || e.message));
    }
  }

  if (current) load();
}
