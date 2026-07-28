// Chart.js helpers — theme-aware, self-destroying so re-renders don't leak.
const registry = new Map();

const COLORS = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#0891b2', '#7c3aed', '#db2777', '#0d9488', '#ca8a04', '#4f46e5'];

function isDark() {
  return document.documentElement.getAttribute('data-theme') === 'dark';
}

function baseOptions(extra = {}) {
  const grid = isDark() ? 'rgba(148,163,184,.15)' : 'rgba(15,23,42,.08)';
  const tick = isDark() ? '#94a3b8' : '#64748b';
  return {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { labels: { color: tick, boxWidth: 12, font: { size: 11 } }, position: 'bottom' },
    },
    scales: extra.noScales
      ? {}
      : {
          x: { grid: { color: grid }, ticks: { color: tick, font: { size: 10 } } },
          y: { grid: { color: grid }, ticks: { color: tick, font: { size: 10 } }, beginAtZero: true },
        },
    ...extra.options,
  };
}

function make(canvas, config) {
  if (!window.Chart || !canvas) return null;
  if (registry.has(canvas)) {
    registry.get(canvas).destroy();
    registry.delete(canvas);
  }
  const chart = new window.Chart(canvas, config);
  registry.set(canvas, chart);
  return chart;
}

export function destroyAll() {
  for (const c of registry.values()) c.destroy();
  registry.clear();
}

export function doughnut(canvas, labels, data, opts = {}) {
  return make(canvas, {
    type: opts.type || 'doughnut',
    data: {
      labels,
      datasets: [{ data, backgroundColor: COLORS, borderWidth: 2, borderColor: isDark() ? '#131c2e' : '#fff' }],
    },
    options: baseOptions({ noScales: true, options: { cutout: opts.type === 'pie' ? 0 : '62%' } }),
  });
}

export function bar(canvas, labels, data, { label = '', color = COLORS[0], horizontal = false } = {}) {
  return make(canvas, {
    type: 'bar',
    data: { labels, datasets: [{ label, data, backgroundColor: color, borderRadius: 6, maxBarThickness: 34 }] },
    options: baseOptions({ options: { indexAxis: horizontal ? 'y' : 'x', plugins: { legend: { display: !!label } } } }),
  });
}

export function multiBar(canvas, labels, datasets) {
  return make(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: datasets.map((d, i) => ({ label: d.label, data: d.data, backgroundColor: d.color || COLORS[i], borderRadius: 5, maxBarThickness: 26 })),
    },
    options: baseOptions(),
  });
}

export function line(canvas, labels, datasets) {
  return make(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: datasets.map((d, i) => ({
        label: d.label,
        data: d.data,
        borderColor: d.color || COLORS[i],
        backgroundColor: (d.color || COLORS[i]) + '22',
        fill: true,
        tension: 0.35,
        pointRadius: 2,
        borderWidth: 2,
      })),
    },
    options: baseOptions(),
  });
}

export { COLORS };
