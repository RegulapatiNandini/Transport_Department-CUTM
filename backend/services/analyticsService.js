// Dashboard analytics: KPI cards + chart datasets, aggregated in JS from the
// collections for clarity. Everything reflects live MySQL data.
const { models } = require('../models');
const { parseDate, daysUntil } = require('../utils/dates');
const { computeAlerts } = require('./alertService');

const {
  Vehicle, Driver, Route, Student, Trip, Maintenance, Fuel, Insurance,
  Pollution, Expense, Notification,
} = models;

const monthKey = (d) => (parseDate(d) || '').slice(0, 7);
const yearKey = (d) => (parseDate(d) || '').slice(0, 4);

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function last12() {
  const out = [];
  const now = new Date();
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: `${MONTH_LABELS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`,
    });
  }
  return out;
}

function tally(items, keyFn) {
  const map = {};
  for (const it of items) {
    const k = keyFn(it) || 'Unknown';
    map[k] = (map[k] || 0) + 1;
  }
  return map;
}

function sumBy(items, monthField, valueField, buckets) {
  const idx = Object.fromEntries(buckets.map((b, i) => [b.key, i]));
  const data = buckets.map(() => 0);
  for (const it of items) {
    const k = monthKey(it[monthField]);
    if (k in idx) data[idx[k]] += Number(it[valueField] || 0);
  }
  return data.map((n) => Math.round(n));
}

async function getDashboard() {
  const [vehicles, drivers, routes, students, trips, maintenance, fuel, insurance, pollution, expenses] =
    await Promise.all([
      Vehicle.findAll({ raw: true }), Driver.findAll({ raw: true }), Route.findAll({ raw: true }), Student.findAll({ raw: true }),
      Trip.findAll({ raw: true }), Maintenance.findAll({ raw: true }), Fuel.findAll({ raw: true }), Insurance.findAll({ raw: true }),
      Pollution.findAll({ raw: true }), Expense.findAll({ raw: true }),
    ]);

  const buckets = last12();
  const thisMonth = monthKey(new Date().toISOString());
  const thisYear = yearKey(new Date().toISOString());

  const inThisMonth = (arr, f) => arr.filter((x) => monthKey(x[f]) === thisMonth);
  const inThisYear = (arr, f) => arr.filter((x) => yearKey(x[f]) === thisYear);

  const money = (arr, f) => arr.reduce((s, x) => s + Number(x[f] || 0), 0);

  const monthlyExpense =
    money(inThisMonth(fuel, 'fuelDate'), 'amount') +
    money(inThisMonth(maintenance, 'serviceDate'), 'totalCost') +
    money(inThisMonth(expenses, 'expenseDate'), 'amount');
  const yearlyExpense =
    money(inThisYear(fuel, 'fuelDate'), 'amount') +
    money(inThisYear(maintenance, 'serviceDate'), 'totalCost') +
    money(inThisYear(expenses, 'expenseDate'), 'amount');

  const maintenanceDue = maintenance.filter((m) => {
    const du = daysUntil(m.nextService);
    return du !== null && du <= 30;
  }).length;
  const insuranceExpiring = insurance.filter((i) => {
    const du = daysUntil(i.expiryDate);
    return du !== null && du <= 30;
  }).length;
  const pollutionDue = pollution.filter((p) => {
    const du = daysUntil(p.expiryDate);
    return du !== null && du <= 30;
  }).length;

  const todayIso = parseDate(new Date().toISOString());
  const todaysTrips = trips.filter((t) => parseDate(t.tripDate) === todayIso).length;

  const stats = {
    totalVehicles: vehicles.length,
    lmv: vehicles.filter((v) => v.vehicleType === 'LMV').length,
    hmv: vehicles.filter((v) => v.vehicleType === 'HMV').length,
    drivers: drivers.filter((d) => /driver/i.test(d.designation || '')).length || drivers.length,
    totalStaff: drivers.length,
    routes: routes.length,
    activeRoutes: routes.filter((r) => r.status === 'Active').length,
    studentsUsingTransport: students.length,
    todaysTrips,
    maintenanceDue,
    insuranceExpiring,
    pollutionDue,
    monthlyExpenses: Math.round(monthlyExpense),
    yearlyExpenses: Math.round(yearlyExpense),
  };

  // ---- Charts ----
  const availability = tally(vehicles, (v) => v.status || 'Active');
  const driverAlloc = tally(drivers, (d) => d.status || 'Available');
  const fleetByCategory = tally(vehicles, (v) => v.category || 'Other');

  const routeUsage = routes
    .slice()
    .sort((a, b) => (b.seatingCapacity || 0) - (a.seatingCapacity || 0))
    .map((r) => ({ label: r.routeNumber || r.routeName, value: r.seatingCapacity || 0 }));

  const yearMap = {};
  for (const set of [
    [fuel, 'fuelDate', 'amount'],
    [maintenance, 'serviceDate', 'totalCost'],
    [expenses, 'expenseDate', 'amount'],
  ]) {
    for (const x of set[0]) {
      const y = yearKey(x[set[1]]);
      if (!y) continue;
      yearMap[y] = (yearMap[y] || 0) + Number(x[set[2]] || 0);
    }
  }
  const years = Object.keys(yearMap).sort();

  const charts = {
    labels12: buckets.map((b) => b.label),
    fuelConsumption: sumBy(fuel, 'fuelDate', 'quantity', buckets),
    fuelSpend: sumBy(fuel, 'fuelDate', 'amount', buckets),
    maintenanceTrend: sumBy(maintenance, 'serviceDate', 'totalCost', buckets),
    monthlyExpenses: buckets.map((b, i) =>
      sumBy(fuel, 'fuelDate', 'amount', buckets)[i] +
      sumBy(maintenance, 'serviceDate', 'totalCost', buckets)[i] +
      sumBy(expenses, 'expenseDate', 'amount', buckets)[i]
    ),
    yearlyExpenses: { labels: years, data: years.map((y) => Math.round(yearMap[y])) },
    vehicleAvailability: availability,
    driverAllocation: driverAlloc,
    fleetByCategory,
    routeUsage,
  };

  const alerts = (await computeAlerts(60)).slice(0, 10);
  const recent = await Notification.findAll({ order: [['date', 'DESC']], limit: 6, raw: true });

  return { stats, charts, alerts, recent: recent.map((n) => ({ ...n, id: n.code })) };
}

module.exports = { getDashboard };
