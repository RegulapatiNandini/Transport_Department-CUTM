// Table rendering: cell formatting by column type + a sortable table builder.
import { h, escapeHtml, statusBadge, badge, money, fmtDate, fmtDateTime, expiryBadge } from './ui.js';

export function cellNode(col, row) {
  const v = row[col.key];
  switch (col.type) {
    case 'status':
      return statusBadge(v);
    case 'badge':
      return badge(v || '—', 'primary');
    case 'type':
      return badge(v || '—', v === 'HMV' ? 'info' : 'primary');
    case 'money':
      return document.createTextNode(money(v));
    case 'date':
      return document.createTextNode(fmtDate(v));
    case 'datetime':
      return document.createTextNode(fmtDateTime(v));
    case 'expiry':
      return expiryBadge(v);
    case 'bool':
      return badge(v ? 'Yes' : 'No', v ? 'success' : 'neutral');
    case 'file':
      return row.documentUrl
        ? h('a', { href: row.documentUrl, target: '_blank', class: 'link-btn' }, v || 'View')
        : document.createTextNode(v || '—');
    default: {
      const s = v === 0 ? '0' : v == null || v === '' ? '—' : String(v);
      const span = h('span', { title: s.length > 42 ? s : null }, s.length > 42 ? s.slice(0, 40) + '…' : s);
      return span;
    }
  }
}

// Build a sortable table. actions: (row) -> [nodes]. onSort(key).
export function buildTable(columns, rows, { sort, order, onSort, actions, onRowClick } = {}) {
  const thead = h('thead', {}, [
    h(
      'tr',
      {},
      [
        ...columns.map((col) =>
          h(
            'th',
            { onClick: onSort ? () => onSort(col.key) : null },
            [
              col.label,
              sort === col.key ? h('span', { class: 'sort-ind' }, order === 'desc' ? ' ▼' : ' ▲') : null,
            ]
          )
        ),
        actions ? h('th', { style: 'text-align:right' }, 'Actions') : null,
      ]
    ),
  ]);

  let body;
  if (!rows.length) {
    body = h('tbody', {}, [
      h('tr', { class: 'empty-row' }, [
        h('td', { colspan: columns.length + (actions ? 1 : 0) }, 'No records found'),
      ]),
    ]);
  } else {
    body = h(
      'tbody',
      {},
      rows.map((row) =>
        h(
          'tr',
          { onClick: onRowClick ? (e) => { if (!e.target.closest('.row-actions')) onRowClick(row); } : null, style: onRowClick ? 'cursor:pointer' : null },
          [
            ...columns.map((col) => h('td', {}, [cellNode(col, row)])),
            actions ? h('td', {}, [h('div', { class: 'row-actions', style: 'justify-content:flex-end' }, actions(row))]) : null,
          ]
        )
      )
    );
  }

  return h('div', { class: 'table-wrap' }, [h('table', { class: 'table' }, [thead, body])]);
}

export function pagination({ page, pages, total, limit, onPage }) {
  const from = total === 0 ? 0 : (page - 1) * limit + 1;
  const to = Math.min(total, page * limit);
  const btns = [];
  btns.push(h('button', { class: 'page-btn', disabled: page <= 1, onClick: () => onPage(page - 1) }, '‹'));
  const windowStart = Math.max(1, page - 2);
  const windowEnd = Math.min(pages, windowStart + 4);
  for (let p = windowStart; p <= windowEnd; p++) {
    btns.push(h('button', { class: `page-btn ${p === page ? 'active' : ''}`, onClick: () => onPage(p) }, String(p)));
  }
  btns.push(h('button', { class: 'page-btn', disabled: page >= pages, onClick: () => onPage(page + 1) }, '›'));

  return h('div', { class: 'pagination' }, [
    h('span', { class: 'info' }, `Showing ${from}–${to} of ${total}`),
    ...btns,
  ]);
}
