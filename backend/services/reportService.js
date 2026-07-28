// Report builder + exporters (JSON / CSV / Excel / PDF). Each report type maps a
// collection to a labelled column set; exporters render tabular downloads.
const XLSX = require('xlsx');
const PDFDocument = require('pdfkit');
const { models } = require('../models');

const {
  Vehicle, Driver, Route, Stoppage, Maintenance, Fuel, Insurance,
  Pollution, Fitness, Permit, Expense, TransportFee,
} = models;

// column: { key, label, money? }
const REPORTS = {
  vehicle: {
    title: 'Vehicle Report', model: Vehicle, sort: { code: 1 },
    columns: [
      { key: 'code', label: 'Code' }, { key: 'vehicleNumber', label: 'Vehicle No' },
      { key: 'vehicleType', label: 'Type' }, { key: 'category', label: 'Category' },
      { key: 'brand', label: 'Brand' }, { key: 'model', label: 'Model' },
      { key: 'seatingCapacity', label: 'Seats' }, { key: 'fuelType', label: 'Fuel' },
      { key: 'assignedRoute', label: 'Route' }, { key: 'assignedDriver', label: 'Driver' },
      { key: 'status', label: 'Status' },
    ],
  },
  driver: {
    title: 'Driver Report', model: Driver, sort: { code: 1 },
    columns: [
      { key: 'employeeId', label: 'Emp ID' }, { key: 'name', label: 'Name' },
      { key: 'designation', label: 'Designation' }, { key: 'mobile', label: 'Mobile' },
      { key: 'licenseNumber', label: 'License No' }, { key: 'licenseExpiry', label: 'Lic. Expiry' },
      { key: 'assignedVehicle', label: 'Vehicle' }, { key: 'assignedRoute', label: 'Route' },
      { key: 'status', label: 'Status' },
    ],
  },
  route: {
    title: 'Route Report', model: Route, sort: { code: 1 },
    columns: [
      { key: 'routeNumber', label: 'Route' }, { key: 'routeName', label: 'Name' },
      { key: 'source', label: 'Source' }, { key: 'destination', label: 'Destination' },
      { key: 'seatingCapacity', label: 'Seats' }, { key: 'assignedVehicle', label: 'Bus' },
      { key: 'assignedDriver', label: 'Driver' }, { key: 'fee', label: 'Fee', money: true },
      { key: 'stopsCount', label: 'Stops' }, { key: 'status', label: 'Status' },
    ],
  },
  stoppage: {
    title: 'Stoppage Report', model: Stoppage, sort: { routeNumber: 1, stopNumber: 1 },
    columns: [
      { key: 'routeNumber', label: 'Route' }, { key: 'stopNumber', label: '#' },
      { key: 'stopName', label: 'Stop Name' }, { key: 'arrivalTime', label: 'Arrival' },
      { key: 'departureTime', label: 'Departure' }, { key: 'studentsBoarding', label: 'Boarding' },
    ],
  },
  maintenance: {
    title: 'Maintenance Report', model: Maintenance, sort: { serviceDate: -1 },
    columns: [
      { key: 'serviceDate', label: 'Date' }, { key: 'vehicleNumber', label: 'Vehicle' },
      { key: 'description', label: 'Work' }, { key: 'workshop', label: 'Workshop' },
      { key: 'parts', label: 'Parts', money: true }, { key: 'labour', label: 'Labour', money: true },
      { key: 'totalCost', label: 'Total', money: true }, { key: 'nextService', label: 'Next Service' },
      { key: 'status', label: 'Status' },
    ],
  },
  fuel: {
    title: 'Fuel Report', model: Fuel, sort: { fuelDate: -1 },
    columns: [
      { key: 'fuelDate', label: 'Date' }, { key: 'vehicleNumber', label: 'Vehicle' },
      { key: 'quantity', label: 'Qty (L)' }, { key: 'price', label: 'Rate', money: true },
      { key: 'amount', label: 'Amount', money: true }, { key: 'mileage', label: 'Mileage' },
      { key: 'fuelStation', label: 'Station' }, { key: 'odometer', label: 'Odometer' },
    ],
  },
  insurance: {
    title: 'Insurance Report', model: Insurance, sort: { expiryDate: 1 },
    columns: [
      { key: 'vehicleNumber', label: 'Vehicle' }, { key: 'company', label: 'Insurer' },
      { key: 'policyNumber', label: 'Policy No' }, { key: 'coverage', label: 'Coverage' },
      { key: 'startDate', label: 'Start' }, { key: 'expiryDate', label: 'Expiry' },
      { key: 'premium', label: 'Premium', money: true }, { key: 'renewalStatus', label: 'Status' },
    ],
  },
  pollution: {
    title: 'Pollution (PUC) Report', model: Pollution, sort: { expiryDate: 1 },
    columns: [
      { key: 'vehicleNumber', label: 'Vehicle' }, { key: 'certificateNumber', label: 'Cert No' },
      { key: 'issueDate', label: 'Issued' }, { key: 'expiryDate', label: 'Expiry' },
    ],
  },
  fitness: {
    title: 'Fitness Report', model: Fitness, sort: { expiryDate: 1 },
    columns: [
      { key: 'vehicleNumber', label: 'Vehicle' }, { key: 'certificateNumber', label: 'Cert No' },
      { key: 'issueDate', label: 'Issued' }, { key: 'expiryDate', label: 'Expiry' },
      { key: 'status', label: 'Status' },
    ],
  },
  permit: {
    title: 'Permit Report', model: Permit, sort: { expiryDate: 1 },
    columns: [
      { key: 'vehicleNumber', label: 'Vehicle' }, { key: 'permitNumber', label: 'Permit No' },
      { key: 'permitType', label: 'Type' }, { key: 'state', label: 'State' },
      { key: 'issueDate', label: 'Issued' }, { key: 'expiryDate', label: 'Expiry' },
    ],
  },
  expense: {
    title: 'Expense Report', model: Expense, sort: { expenseDate: -1 },
    columns: [
      { key: 'expenseDate', label: 'Date' }, { key: 'category', label: 'Category' },
      { key: 'vehicleNumber', label: 'Vehicle' }, { key: 'description', label: 'Description' },
      { key: 'amount', label: 'Amount', money: true }, { key: 'paidTo', label: 'Paid To' },
      { key: 'mode', label: 'Mode' },
    ],
  },
  fee: {
    title: 'Transport Fee Report', model: TransportFee, sort: { code: 1 },
    columns: [
      { key: 'studentName', label: 'Student' }, { key: 'route', label: 'Route' },
      { key: 'academicYear', label: 'Year' }, { key: 'amount', label: 'Amount', money: true },
      { key: 'paidAmount', label: 'Paid', money: true }, { key: 'dueAmount', label: 'Due', money: true },
      { key: 'status', label: 'Status' }, { key: 'receiptNumber', label: 'Receipt' },
    ],
  },
};

function listReports() {
  return Object.entries(REPORTS).map(([key, r]) => ({ key, title: r.title }));
}

function fmt(val, money) {
  if (val === null || val === undefined) return '';
  if (money) return Number(val || 0).toLocaleString('en-IN');
  return String(val);
}

// Convert Mongoose-style sort { field: 1/-1 } to Sequelize order arrays
function toSequelizeOrder(sort) {
  if (!sort) return [['createdAt', 'DESC']];
  return Object.entries(sort).map(([col, dir]) => [col, dir === -1 ? 'DESC' : 'ASC']);
}

async function buildReport(type, query = {}) {
  const def = REPORTS[type];
  if (!def) return null;
  const rows = await def.model.findAll({
    order: toSequelizeOrder(def.sort),
    raw: true,
  });

  const summary = {};
  for (const c of def.columns) {
    if (c.money) summary[c.key] = rows.reduce((s, r) => s + Number(r[c.key] || 0), 0);
  }

  return {
    key: type,
    title: def.title,
    columns: def.columns,
    rows,
    count: rows.length,
    summary,
    generatedAt: new Date().toISOString(),
  };
}

// ---------- Exporters ----------
function csvEscape(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCSV(report) {
  const head = report.columns.map((c) => csvEscape(c.label)).join(',');
  const lines = report.rows.map((r) =>
    report.columns.map((c) => csvEscape(fmt(r[c.key], c.money))).join(',')
  );
  return [head, ...lines].join('\r\n');
}

function toXLSX(report) {
  const aoa = [report.columns.map((c) => c.label)];
  for (const r of report.rows) aoa.push(report.columns.map((c) => (c.money ? Number(r[c.key] || 0) : r[c.key] ?? '')));
  // total row for money columns
  if (Object.keys(report.summary).length) {
    aoa.push(report.columns.map((c, i) => (i === 0 ? 'TOTAL' : c.money ? Number(report.summary[c.key] || 0) : '')));
  }
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = report.columns.map((c) => ({ wch: Math.max(10, c.label.length + 4) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, report.title.slice(0, 28));
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

function toPDF(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 28 });
    const chunks = [];
    doc.on('data', (d) => chunks.push(d));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const startX = doc.page.margins.left;

    // Header
    doc.fillColor('#1e3a8a').fontSize(16).text('Centurion University — Transport ERP', { align: 'left' });
    doc.moveDown(0.2);
    doc.fillColor('#111').fontSize(13).text(report.title);
    doc.fillColor('#666').fontSize(8).text(
      `Generated: ${new Date(report.generatedAt).toLocaleString()}   |   Records: ${report.count}`
    );
    doc.moveDown(0.6);

    const cols = report.columns;
    const colW = pageW / cols.length;
    const rowH = 16;
    let y = doc.y;

    const drawHeader = () => {
      doc.rect(startX, y, pageW, rowH).fill('#1e3a8a');
      doc.fillColor('#fff').fontSize(7.5).font('Helvetica-Bold');
      cols.forEach((c, i) => {
        doc.text(c.label, startX + i * colW + 3, y + 4, { width: colW - 6, ellipsis: true });
      });
      y += rowH;
      doc.font('Helvetica').fillColor('#111');
    };
    drawHeader();

    report.rows.forEach((r, idx) => {
      if (y + rowH > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
        y = doc.page.margins.top;
        drawHeader();
      }
      if (idx % 2 === 0) doc.rect(startX, y, pageW, rowH).fill('#f1f5f9').fillColor('#111');
      doc.fillColor('#111').fontSize(7);
      cols.forEach((c, i) => {
        doc.text(fmt(r[c.key], c.money), startX + i * colW + 3, y + 4.5, { width: colW - 6, ellipsis: true });
      });
      y += rowH;
    });

    // Totals
    if (Object.keys(report.summary).length) {
      if (y + rowH > doc.page.height - doc.page.margins.bottom) { doc.addPage(); y = doc.page.margins.top; }
      doc.rect(startX, y, pageW, rowH).fill('#dbeafe').fillColor('#111');
      doc.font('Helvetica-Bold').fontSize(7.5);
      cols.forEach((c, i) => {
        const txt = i === 0 ? 'TOTAL' : c.money ? fmt(report.summary[c.key], true) : '';
        doc.text(txt, startX + i * colW + 3, y + 4, { width: colW - 6, ellipsis: true });
      });
    }

    doc.end();
  });
}

module.exports = { listReports, buildReport, toCSV, toXLSX, toPDF, REPORTS };
