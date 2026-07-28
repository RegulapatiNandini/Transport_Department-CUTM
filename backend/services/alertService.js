// Alert engine: scans compliance documents, driver licenses and maintenance
// schedules for upcoming/overdue expiries. Used by the dashboard "upcoming
// expiries" panel and to (re)generate notification records.
const { models } = require('../models');
const { daysUntil } = require('../utils/dates');
const { nextCode } = require('../utils/codes');

const { Insurance, Pollution, Fitness, Permit, RcBook, Driver, Maintenance, Notification } = models;

const DOC_SOURCES = [
  { model: Insurance, type: 'Insurance', field: 'expiryDate', ref: 'policyNumber' },
  { model: Pollution, type: 'Pollution', field: 'expiryDate', ref: 'certificateNumber' },
  { model: Fitness, type: 'Fitness', field: 'expiryDate', ref: 'certificateNumber' },
  { model: Permit, type: 'Permit', field: 'expiryDate', ref: 'permitNumber' },
  { model: RcBook, type: 'RC Book', field: 'expiryDate', ref: 'registrationNumber' },
];

function severityFor(days) {
  if (days < 0) return 'critical';
  if (days <= 7) return 'critical';
  if (days <= 30) return 'warning';
  return 'info';
}

function phrase(days) {
  if (days < 0) return `expired ${Math.abs(days)} day(s) ago`;
  if (days === 0) return 'expires today';
  return `expires in ${days} day(s)`;
}

// Returns a sorted list of alert objects for anything expiring within `withinDays`.
async function computeAlerts(withinDays = 60) {
  const alerts = [];

  for (const src of DOC_SOURCES) {
    const docs = await src.model.findAll({ raw: true });
    for (const d of docs) {
      const du = daysUntil(d[src.field]);
      if (du === null || du > withinDays) continue;
      alerts.push({
        category: src.type,
        vehicleNumber: d.vehicleNumber || '',
        vehicleCode: d.vehicleCode || '',
        reference: d[src.ref] || '',
        expiryDate: d[src.field],
        daysUntil: du,
        severity: severityFor(du),
        title: `${src.type} ${phrase(du)}`,
        message: `${src.type} (${d[src.ref] || 'n/a'}) for ${d.vehicleNumber || 'vehicle'} ${phrase(du)}.`,
      });
    }
  }

  // Driver licenses
  const drivers = await Driver.findAll({ raw: true });
  for (const d of drivers) {
    const du = daysUntil(d.licenseExpiry);
    if (du === null || du > withinDays) continue;
    alerts.push({
      category: 'License',
      vehicleNumber: d.assignedVehicle || '',
      reference: d.licenseNumber || '',
      expiryDate: d.licenseExpiry,
      daysUntil: du,
      severity: severityFor(du),
      title: `Driving license ${phrase(du)}`,
      message: `License ${d.licenseNumber || ''} of ${d.name} ${phrase(du)}.`,
    });
  }

  // Upcoming/overdue maintenance
  const maint = await Maintenance.findAll({ raw: true });
  for (const m of maint) {
    const du = daysUntil(m.nextService);
    if (du === null || du > withinDays) continue;
    alerts.push({
      category: 'Maintenance',
      vehicleNumber: m.vehicleNumber || '',
      vehicleCode: m.vehicleCode || '',
      reference: m.description || '',
      expiryDate: m.nextService,
      daysUntil: du,
      severity: severityFor(du),
      title: `Service due ${phrase(du)}`,
      message: `${m.vehicleNumber || 'Vehicle'} next service (${m.description || 'general'}) ${phrase(du)}.`,
    });
  }

  alerts.sort((a, b) => a.daysUntil - b.daysUntil);
  return alerts;
}

// Persist notifications for the current critical/warning alerts. Idempotent.
async function syncNotifications() {
  const alerts = (await computeAlerts(45)).filter((a) => a.severity !== 'info');
  let count = 0;
  for (const a of alerts) {
    const entity = `${a.category}:${a.vehicleNumber || a.reference}`;
    const existing = await Notification.findOne({ where: { entity, type: 'expiry' } });
    const payload = {
      title: a.title,
      message: a.message,
      type: 'expiry',
      severity: a.severity,
      entity,
      date: new Date(),
    };
    if (existing) {
      Object.assign(existing, payload, { read: false });
      await existing.save();
    } else {
      await Notification.create({ code: await nextCode(Notification), ...payload });
    }
    count += 1;
  }
  return count;
}

module.exports = { computeAlerts, syncNotifications, severityFor };
