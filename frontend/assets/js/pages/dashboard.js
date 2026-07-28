// Dashboard: live KPI cards, Chart.js analytics and alert/notification panels.
import { api } from '../api.js';
import { h, clear, icons, spinner, money, fmtDate } from '../ui.js';
import { doughnut, bar, line, destroyAll } from '../charts.js';

const CARDS = [
  { key: 'totalVehicles', label: 'Total Vehicles', icon: 'bus', tone: 'primary' },
  { key: 'lmv', label: 'LMV', icon: 'car', tone: 'info' },
  { key: 'hmv', label: 'HMV', icon: 'truck', tone: 'info' },
  { key: 'totalStaff', label: 'Drivers & Staff', icon: 'users', tone: 'primary' },
  { key: 'routes', label: 'Routes', icon: 'route', tone: 'success' },
  { key: 'studentsUsingTransport', label: 'Students on Transport', icon: 'graduation-cap', tone: 'primary' },
  { key: 'todaysTrips', label: "Today's Trips", icon: 'navigation', tone: 'info' },
  { key: 'maintenanceDue', label: 'Maintenance Due', icon: 'wrench', tone: 'warning' },
  { key: 'insuranceExpiring', label: 'Insurance Expiring', icon: 'shield-check', tone: 'warning' },
  { key: 'pollutionDue', label: 'Pollution Due', icon: 'leaf', tone: 'warning' },
  { key: 'monthlyExpenses', label: 'Monthly Expenses', icon: 'receipt', tone: 'danger', money: true },
  { key: 'yearlyExpenses', label: 'Yearly Expenses', icon: 'indian-rupee', tone: 'success', money: true },
];

const ALERT_ICON = { Insurance: 'shield-check', Pollution: 'leaf', Fitness: 'badge-check', Permit: 'scroll', 'RC Book': 'file-text', License: 'id-card', Maintenance: 'wrench' };

function statCard(c, stats) {
  const raw = stats[c.key] ?? 0;
  return h('div', { class: `card stat-card tone-${c.tone}` }, [
    h('div', { class: 'stat-icon' }, [h('i', { 'data-lucide': c.icon })]),
    h('div', {}, [
      h('div', { class: 'label' }, c.label),
      h('div', { class: 'value' }, c.money ? money(raw) : String(raw)),
    ]),
  ]);
}

function chartCard(title, sub, canvasId) {
  const canvas = h('canvas', { id: canvasId });
  return {
    node: h('div', { class: 'card chart-card' }, [
      h('h3', {}, title),
      h('div', { class: 'chart-sub' }, sub),
      h('div', { class: 'chart-canvas-wrap' }, [canvas]),
    ]),
    canvas,
  };
}

function alertPanel(alerts) {
  const list = alerts.length
    ? alerts.slice(0, 8).map((a) =>
        h('div', { class: `alert-item sev-${a.severity}` }, [
          h('div', { class: 'a-icon' }, [h('i', { 'data-lucide': ALERT_ICON[a.category] || 'alert-triangle' })]),
          h('div', { style: 'flex:1' }, [
            h('div', { class: 'a-title' }, a.title),
            h('div', { class: 'a-msg' }, a.message),
          ]),
          h('div', { class: 'a-time' }, a.expiryDate ? fmtDate(a.expiryDate) : ''),
        ])
      )
    : [h('div', { class: 'center-pad' }, 'No upcoming expiries 🎉')];
  return h('div', { class: 'card' }, [
    h('div', { class: 'modal-header' }, [h('h3', {}, [h('i', { 'data-lucide': 'alert-triangle', style: 'vertical-align:-3px;margin-right:6px' }), 'Upcoming Expiries & Alerts'])]),
    h('div', {}, list),
  ]);
}

function recentPanel(recent) {
  const list = recent.length
    ? recent.map((n) =>
        h('div', { class: `alert-item sev-${n.severity || 'info'}` }, [
          h('div', { class: 'a-icon' }, [h('i', { 'data-lucide': 'bell' })]),
          h('div', { style: 'flex:1' }, [h('div', { class: 'a-title' }, n.title), h('div', { class: 'a-msg' }, n.message)]),
          h('div', { class: 'a-time' }, fmtDate((n.date || '').slice(0, 10))),
        ])
      )
    : [h('div', { class: 'center-pad' }, 'No notifications')];
  return h('div', { class: 'card' }, [
    h('div', { class: 'modal-header' }, [h('h3', {}, [h('i', { 'data-lucide': 'bell', style: 'vertical-align:-3px;margin-right:6px' }), 'Recent Notifications'])]),
    h('div', {}, list),
  ]);
}

export async function dashboardPage(container, ctx) {
  container.appendChild(h('div', { class: 'page-head' }, [
    h('div', {}, [h('h2', {}, `Welcome back, ${ctx.user.name.split(' ')[0]}`), h('div', { class: 'sub' }, 'Live overview of Centurion University transport operations')]),
  ]));
  const host = h('div', {}, [spinner()]);
  container.appendChild(host);

  let data;
  try {
    const res = await api.get('/dashboard');
    data = res.data;
  } catch (e) {
    clear(host);
    host.appendChild(h('div', { class: 'center-pad' }, (e.data && e.data.error) || e.message));
    return;
  }
  const { stats, charts, alerts, recent } = data;
  clear(host);

  // KPI cards
  host.appendChild(h('div', { class: 'grid kpi-grid', style: 'margin-bottom:18px' }, CARDS.map((c) => statCard(c, stats))));

  // Charts
  const avail = chartCard('Fleet Availability', 'Vehicles by status', 'ch-avail');
  const drv = chartCard('Driver Allocation', 'Staff by duty status', 'ch-drv');
  const comp = chartCard('Fleet Composition', 'Vehicles by category', 'ch-comp');
  const route = chartCard('Route Utilisation', 'Seating capacity per route', 'ch-route');
  const monthly = chartCard('Monthly Expenses', 'Fuel + maintenance + other (12 mo)', 'ch-monthly');
  const fuel = chartCard('Fuel Consumption', 'Litres per month', 'ch-fuel');
  const maint = chartCard('Maintenance Trend', 'Service spend per month', 'ch-maint');
  const yearly = chartCard('Yearly Expenses', 'Total spend per year', 'ch-yearly');

  host.appendChild(h('div', { class: 'grid charts-grid', style: 'margin-bottom:18px' }, [avail.node, drv.node, comp.node, route.node, monthly.node, fuel.node, maint.node, yearly.node]));

  // Panels
  host.appendChild(h('div', { class: 'grid', style: 'grid-template-columns:1fr 1fr;align-items:start' }, [alertPanel(alerts || []), recentPanel(recent || [])]));

  icons();

  // Render charts (after canvases are in the DOM)
  destroyAll();
  const av = charts.vehicleAvailability || {};
  doughnut(avail.canvas, Object.keys(av), Object.values(av));
  const da = charts.driverAllocation || {};
  doughnut(drv.canvas, Object.keys(da), Object.values(da));
  const fc = charts.fleetByCategory || {};
  doughnut(comp.canvas, Object.keys(fc), Object.values(fc), { type: 'pie' });
  const ru = charts.routeUsage || [];
  bar(route.canvas, ru.map((r) => r.label), ru.map((r) => r.value), { label: 'Seats', horizontal: true, color: '#0891b2' });
  line(monthly.canvas, charts.labels12, [{ label: 'Expenses (₹)', data: charts.monthlyExpenses, color: '#dc2626' }]);
  bar(fuel.canvas, charts.labels12, charts.fuelConsumption, { label: 'Litres', color: '#16a34a' });
  line(maint.canvas, charts.labels12, [{ label: 'Maintenance (₹)', data: charts.maintenanceTrend, color: '#d97706' }]);
  const ye = charts.yearlyExpenses || { labels: [], data: [] };
  bar(yearly.canvas, ye.labels, ye.data, { label: 'Yearly (₹)', color: '#2563eb' });
}
