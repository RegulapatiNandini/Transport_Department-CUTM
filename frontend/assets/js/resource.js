// Generic CRUD page rendered entirely from config: toolbar (search + filters),
// sortable/paginated table, view/add/edit modals, delete, upload and CSV export.
import { api, qstr } from './api.js';
import { RESOURCES } from './config.js';
import { h, clear, icons, spinner, toast, openModal, confirmModal, fmtDate, escapeHtml } from './ui.js';
import { buildTable, pagination } from './table.js';

const debounce = (fn, ms = 300) => {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
};

function coerce(field, raw) {
  if (field.type === 'number') return raw === '' || raw == null ? undefined : Number(raw);
  return raw;
}

// -------- form / detail modals --------
function fieldControl(field, value) {
  const common = { name: field.key, id: `f_${field.key}` };
  if (field.type === 'select') {
    const sel = h('select', common, [
      h('option', { value: '' }, `Select ${field.label}`),
      ...(field.options || []).map((o) => h('option', { value: String(o), selected: String(value) === String(o) ? 'selected' : null }, String(o))),
    ]);
    return sel;
  }
  if (field.type === 'textarea') {
    return h('textarea', { ...common, rows: 3 }, value == null ? '' : String(value));
  }
  const type = field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : field.type === 'email' ? 'email' : field.type === 'password' ? 'password' : 'text';
  return h('input', { ...common, type, value: value == null ? '' : String(value), step: field.type === 'number' ? 'any' : null });
}

function openForm(cfg, key, record, onSaved) {
  const isEdit = !!record;
  const values = record || {};
  const grid = h('div', { class: 'form-grid' });
  const controls = {};
  for (const field of cfg.fields) {
    const ctrl = fieldControl(field, values[field.key]);
    controls[field.key] = { field, ctrl };
    grid.appendChild(
      h('div', { class: `field ${field.full ? 'full' : ''}` }, [
        h('label', { for: `f_${field.key}` }, [field.label, field.required ? h('span', { class: 'req' }, ' *') : null]),
        ctrl,
        h('div', { class: 'err-msg' }, `${field.label} is required`),
      ])
    );
  }

  const saveBtn = h('button', { class: 'btn btn-primary' }, [h('i', { 'data-lucide': 'save' }), isEdit ? 'Update' : 'Create']);
  const cancelBtn = h('button', { class: 'btn btn-ghost' }, 'Cancel');
  const { close } = openModal({
    title: `${isEdit ? 'Edit' : 'Add'} ${cfg.singular}`,
    size: 'modal-lg',
    body: grid,
    footer: [cancelBtn, saveBtn],
  });
  cancelBtn.addEventListener('click', close);

  saveBtn.addEventListener('click', async () => {
    const payload = {};
    let valid = true;
    for (const [k, { field, ctrl }] of Object.entries(controls)) {
      const raw = ctrl.value.trim();
      const wrap = ctrl.closest('.field');
      if (field.required && !raw) { wrap.classList.add('invalid'); valid = false; continue; }
      wrap.classList.remove('invalid');
      if (field.type === 'password' && !raw) continue; // blank password = keep
      if (k === 'active') { payload.active = raw === 'true'; continue; }
      const val = coerce(field, raw);
      if (val !== undefined) payload[k] = val;
    }
    if (!valid) { toast('warning', 'Missing fields', 'Please fill the required fields.'); return; }
    saveBtn.disabled = true;
    try {
      if (isEdit) await api.patch(`/${key}/${record.id}`, payload);
      else await api.post(`/${key}`, payload);
      toast('success', `${cfg.singular} ${isEdit ? 'updated' : 'created'}`);
      close();
      onSaved();
    } catch (e) {
      saveBtn.disabled = false;
      toast('error', 'Save failed', (e.data && (e.data.error || (e.data.details || []).join(', '))) || e.message);
    }
  });
}

function openImport(cfg, key, onSaved) {
  const fileInput = h('input', { type: 'file', id: 'f_import_file', accept: '.xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel' });
  const note = h('div', { class: 'muted' }, 'Upload an Excel or CSV file with a header row. Each non-empty row will create a new record.');
  const grid = h('div', { class: 'form-grid' }, [
    h('div', { class: 'field full' }, [h('label', {}, ['Excel file ', h('span', { class: 'req' }, '*')]), fileInput]),
    h('div', { class: 'field full' }, [note]),
  ]);
  const saveBtn = h('button', { class: 'btn btn-primary' }, [h('i', { 'data-lucide': 'upload' }), 'Import']);
  const cancelBtn = h('button', { class: 'btn btn-ghost' }, 'Cancel');
  const { close } = openModal({ title: `Import ${cfg.singular}`, size: 'modal-lg', body: grid, footer: [cancelBtn, saveBtn] });
  cancelBtn.addEventListener('click', close);
  icons();
  saveBtn.addEventListener('click', async () => {
    const file = fileInput.files[0];
    if (!file) { toast('warning', 'No file', 'Please choose an Excel file to upload.'); return; }
    saveBtn.disabled = true;
    try {
      await api.importExcel(key, file);
      toast('success', `${cfg.singular} imported`);
      close();
      onSaved();
    } catch (e) {
      saveBtn.disabled = false;
      toast('error', 'Import failed', (e.data && e.data.error) || e.message);
    }
  });
}

function openUpload(cfg, key, onSaved) {
  const fileInput = h('input', { type: 'file', id: 'f_file', accept: '.pdf,image/*' });
  const titleInput = h('input', { type: 'text', id: 'f_title', placeholder: 'Document title' });
  const catSel = h('select', { id: 'f_cat' }, (cfg.fields.find((f) => f.key === 'category').options || []).map((o) => h('option', { value: o }, o)));
  const vehInput = h('input', { type: 'text', id: 'f_veh', placeholder: 'e.g. AP39UH4267' });
  const expInput = h('input', { type: 'date', id: 'f_exp' });
  const notes = h('textarea', { id: 'f_notes', rows: 2, placeholder: 'Notes' });

  const grid = h('div', { class: 'form-grid' }, [
    h('div', { class: 'field full' }, [h('label', {}, [ 'File (PDF/Image) ', h('span', { class: 'req' }, '*')]), fileInput]),
    h('div', { class: 'field full' }, [h('label', {}, 'Title'), titleInput]),
    h('div', { class: 'field' }, [h('label', {}, 'Category'), catSel]),
    h('div', { class: 'field' }, [h('label', {}, 'Vehicle Number'), vehInput]),
    h('div', { class: 'field' }, [h('label', {}, 'Expiry Date'), expInput]),
    h('div', { class: 'field full' }, [h('label', {}, 'Notes'), notes]),
  ]);
  const saveBtn = h('button', { class: 'btn btn-primary' }, [h('i', { 'data-lucide': 'upload' }), 'Upload']);
  const cancelBtn = h('button', { class: 'btn btn-ghost' }, 'Cancel');
  const { close } = openModal({ title: 'Upload Document', size: 'modal-lg', body: grid, footer: [cancelBtn, saveBtn] });
  cancelBtn.addEventListener('click', close);
  icons();
  saveBtn.addEventListener('click', async () => {
    const file = fileInput.files[0];
    if (!file) { toast('warning', 'No file', 'Please choose a file to upload.'); return; }
    saveBtn.disabled = true;
    try {
      await api.upload(file, {
        title: titleInput.value || file.name,
        category: catSel.value,
        vehicleNumber: vehInput.value,
        expiryDate: expInput.value,
        notes: notes.value,
      });
      toast('success', 'Document uploaded');
      close();
      onSaved();
    } catch (e) {
      saveBtn.disabled = false;
      toast('error', 'Upload failed', (e.data && e.data.error) || e.message);
    }
  });
}

function openDetail(cfg, record) {
  const items = [];
  const shown = new Set();
  const push = (label, value, full) => {
    items.push(h('div', { class: `d-item ${full ? 'full' : ''}` }, [
      h('div', { class: 'd-label' }, label),
      h('div', { class: 'd-value' }, value == null || value === '' ? '—' : String(value)),
    ]));
  };
  push('Code', record.code || record.id);
  for (const f of cfg.fields || []) {
    if (shown.has(f.key)) continue;
    shown.add(f.key);
    let val = record[f.key];
    if (f.type === 'date') val = fmtDate(val);
    push(f.label, val, f.full || f.type === 'textarea');
  }
  if (record.documentUrl) items.push(h('div', { class: 'd-item full' }, [h('div', { class: 'd-label' }, 'File'), h('a', { href: record.documentUrl, target: '_blank', class: 'link-btn' }, 'Open document')]));
  const closeBtn = h('button', { class: 'btn btn-primary' }, 'Close');
  const { close } = openModal({ title: `${cfg.singular} details`, body: h('div', { class: 'detail-grid' }, items), footer: [closeBtn] });
  closeBtn.addEventListener('click', close);
}

function toCSV(columns, rows) {
  const esc = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const head = columns.map((c) => esc(c.label)).join(',');
  const lines = rows.map((r) => columns.map((c) => esc(r[c.key])).join(','));
  return [head, ...lines].join('\r\n');
}

// -------- page --------
export function resourcePage(container, key, ctx) {
  const cfg = RESOURCES[key];
  if (!cfg) { container.appendChild(h('div', { class: 'center-pad' }, 'Unknown module')); return; }
  const canWrite = ctx.canWrite && !cfg.readOnly;
  const state = { search: '', filters: {}, sort: '', order: 'asc', page: 1, limit: 10, total: 0, pages: 1 };

  const tableHost = h('div', {}, [spinner()]);

  const addBtn = canWrite
    ? h('button', { class: 'btn btn-primary', onClick: () => (cfg.upload ? openUpload(cfg, key, load) : openForm(cfg, key, null, load)) }, [
        h('i', { 'data-lucide': cfg.upload ? 'upload' : 'plus' }),
        cfg.upload ? 'Upload' : `Add ${cfg.singular}`,
      ])
    : null;

  const importBtn = canWrite
    ? h('button', { class: 'btn btn-ghost', onClick: () => openImport(cfg, key, load) }, [
        h('i', { 'data-lucide': 'file-spreadsheet' }),
        'Import Excel',
      ])
    : null;

  const searchInput = h('input', { type: 'text', placeholder: `Search ${cfg.title.toLowerCase()}...` });
  searchInput.addEventListener('input', debounce(() => { state.search = searchInput.value.trim(); state.page = 1; load(); }));

  const filterControls = (cfg.filters || []).map((flt) => {
    const sel = h('select', { style: 'width:auto;min-width:150px' }, [
      h('option', { value: '' }, `All ${flt.label}`),
      ...flt.options.map((o) => h('option', { value: o }, o)),
    ]);
    sel.addEventListener('change', () => { state.filters[flt.key] = sel.value; state.page = 1; load(); });
    return sel;
  });

  const exportBtn = h('button', { class: 'btn btn-sm', onClick: exportCSV }, [h('i', { 'data-lucide': 'download' }), 'CSV']);

  const toolbar = h('div', { class: 'toolbar' }, [
    h('div', { class: 'search-box' }, [h('i', { 'data-lucide': 'search' }), searchInput]),
    ...filterControls,
    h('div', { class: 'spacer' }),
    exportBtn,
  ]);

  const head = h('div', { class: 'page-head' }, [
    h('div', {}, [h('h2', {}, cfg.title), h('div', { class: 'sub' }, `Manage ${cfg.title.toLowerCase()} records`)]),
    h('div', { class: 'flex gap-8' }, [importBtn, addBtn]),
  ]);

  container.appendChild(head);
  container.appendChild(toolbar);
  container.appendChild(tableHost);
  icons();

  function actions(row) {
    const btns = [
      h('button', { class: 'act-btn', title: 'View', onClick: () => openDetail(cfg, row) }, [h('i', { 'data-lucide': 'eye' })]),
    ];
    if (canWrite) {
      btns.push(h('button', { class: 'act-btn', title: 'Edit', onClick: () => openForm(cfg, key, row, load) }, [h('i', { 'data-lucide': 'pencil' })]));
      btns.push(
        h('button', { class: 'act-btn danger', title: 'Delete', onClick: () => remove(row) }, [h('i', { 'data-lucide': 'trash-2' })])
      );
    }
    return btns;
  }

  async function remove(row) {
    const ok = await confirmModal({ title: `Delete ${cfg.singular}`, message: `Delete "${row.code || row.name || row.id}"? This cannot be undone.` });
    if (!ok) return;
    try {
      await api.del(`/${key}/${row.id}`);
      toast('success', `${cfg.singular} deleted`);
      load();
    } catch (e) {
      toast('error', 'Delete failed', (e.data && e.data.error) || e.message);
    }
  }

  function onSort(colKey) {
    if (state.sort === colKey) state.order = state.order === 'asc' ? 'desc' : 'asc';
    else { state.sort = colKey; state.order = 'asc'; }
    load();
  }

  async function exportCSV() {
    try {
      const res = await api.get(`/${key}${qstr({ ...state.filters, search: state.search, limit: 0, sort: state.sort, order: state.order })}`);
      const csv = toCSV(cfg.columns, res.data || []);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = h('a', { href: url, download: `${key}-${new Date().toISOString().slice(0, 10)}.csv` });
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    } catch (e) {
      toast('error', 'Export failed', e.message);
    }
  }

  async function load() {
    clear(tableHost);
    tableHost.appendChild(spinner());
    try {
      const params = { ...state.filters, search: state.search, page: state.page, limit: state.limit, sort: state.sort, order: state.order };
      const res = await api.get(`/${key}${qstr(params)}`);
      state.total = res.meta ? res.meta.total : (res.data || []).length;
      state.pages = res.meta ? res.meta.pages : 1;
      clear(tableHost);
      tableHost.appendChild(buildTable(cfg.columns, res.data || [], { sort: state.sort, order: state.order, onSort, actions, onRowClick: (r) => openDetail(cfg, r) }));
      tableHost.appendChild(pagination({ page: state.page, pages: state.pages, total: state.total, limit: state.limit, onPage: (p) => { state.page = p; load(); } }));
      icons();
    } catch (e) {
      clear(tableHost);
      tableHost.appendChild(h('div', { class: 'center-pad' }, (e.data && e.data.error) || e.message));
    }
  }

  load();
}
