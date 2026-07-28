// Human-readable business code generation (VEH-001, RTE-011, ...). Codes are
// stable, unique per collection, and derived from the max existing suffix so
// deletions never cause collisions.
const { Op } = require('sequelize');

const PREFIX = {
  User: 'USR', Role: 'ROL', Vehicle: 'VEH', Driver: 'DRV', Route: 'RTE',
  Stoppage: 'STP', Insurance: 'INS', Pollution: 'PUC', RcBook: 'RCB',
  Fitness: 'FIT', Permit: 'PMT', Maintenance: 'MNT', Fuel: 'FUE',
  Document: 'DOC', Notification: 'NTF', Student: 'STU', Faculty: 'FAC',
  Trip: 'TRP', VehicleAssignment: 'ASG', Expense: 'EXP', TransportFee: 'FEE',
  Attendance: 'ATT', GpsLog: 'GPS', AuditLog: 'AUD', Setting: 'SET',
  // QR attendance & fleet module
  Employee: 'EMP', RouteStop: 'RST', RouteAssignment: 'RAS', QrCode: 'QRC',
  ScanEvent: 'SCN', Device: 'DEV', VehiclePosition: 'VPS',
};

function prefixFor(Model) {
  const name = Model.name || Model.modelName;
  return PREFIX[name] || name.slice(0, 3).toUpperCase();
}

function format(prefix, n, width = 3) {
  return `${prefix}-${String(n).padStart(width, '0')}`;
}

// Compute the next code for a model by scanning existing suffixes.
async function nextCode(Model, width = 3) {
  const prefix = prefixFor(Model);
  const rx = new RegExp(`^${prefix}-(\\d+)$`);
  const docs = await Model.findAll({
    attributes: ['code'],
    where: {
      code: { [Op.like]: `${prefix}-%` },
    },
    raw: true,
  });
  let max = 0;
  for (const d of docs) {
    if (!d.code) continue;
    const mtch = String(d.code).match(rx);
    if (mtch) max = Math.max(max, parseInt(mtch[1], 10));
  }
  return format(prefix, max + 1, width);
}

module.exports = { PREFIX, prefixFor, format, nextCode };
