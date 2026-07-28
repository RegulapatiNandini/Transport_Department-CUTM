// Standalone seeder for the QR Attendance & Fleet module. Idempotent: safe to
// re-run. Creates demo employees, routes + stops (real Hyderabad GPS from the
// SDD example), rider assignments, two scanner devices (with printed one-time
// API keys), and generates a signed QR for every active employee.
//
//   node scripts/seed-transport.js         (or: npm run seed:transport)
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const { connectDB, sequelize } = require('../backend/config/db');
const config = require('../backend/config/env');
const logger = require('../backend/utils/logger');

const User = require('../backend/models/User');
const Employee = require('../backend/models/Employee');
const Route = require('../backend/models/Route');
const RouteStop = require('../backend/models/RouteStop');
const RouteAssignment = require('../backend/models/RouteAssignment');
const Device = require('../backend/models/Device');
const QrCode = require('../backend/models/QrCode');
const VehiclePosition = require('../backend/models/VehiclePosition');
const qrService = require('../backend/services/qrService');
const { sha256Hex } = require('../backend/utils/hash');

const OFFICE = { name: 'Corporate Office', lat: 17.4065, lng: 78.4772 };

const ROUTES = [
  {
    code: 'RTE-3A', routeNumber: '3A', routeName: 'Kondapur – HiTech City – Office',
    direction: 'inbound', capacity: 32, seatingCapacity: 32, departureTime: '08:00',
    scheduleDays: 'MON,TUE,WED,THU,FRI', source: 'Kondapur', destination: 'Office',
    assignedVehicle: 'TS09UA1234', status: 'Active',
    stops: [
      { code: 'RST-3A-1', stopSequence: 1, stopName: 'Kondapur Junction', lat: 17.4649, lng: 78.3639, expectedOffsetMin: 0 },
      { code: 'RST-3A-2', stopSequence: 2, stopName: 'Botanical Garden', lat: 17.4501, lng: 78.3660, expectedOffsetMin: 8 },
      { code: 'RST-3A-3', stopSequence: 3, stopName: 'HiTech City MMTS', lat: 17.4435, lng: 78.3772, expectedOffsetMin: 15 },
      { code: 'RST-3A-4', stopSequence: 4, stopName: 'Mindspace', lat: 17.4340, lng: 78.3860, expectedOffsetMin: 22 },
      { code: 'RST-3A-5', stopSequence: 5, stopName: OFFICE.name, lat: OFFICE.lat, lng: OFFICE.lng, expectedOffsetMin: 40 },
    ],
  },
  {
    code: 'RTE-7B', routeNumber: '7B', routeName: 'Gachibowli – Financial District – Office',
    direction: 'inbound', capacity: 40, seatingCapacity: 40, departureTime: '08:15',
    scheduleDays: 'MON,TUE,WED,THU,FRI', source: 'Gachibowli', destination: 'Office',
    assignedVehicle: 'TS09UB5678', status: 'Active',
    stops: [
      { code: 'RST-7B-1', stopSequence: 1, stopName: 'Gachibowli Circle', lat: 17.4401, lng: 78.3489, expectedOffsetMin: 0 },
      { code: 'RST-7B-2', stopSequence: 2, stopName: 'DLF Cyber City', lat: 17.4300, lng: 78.3800, expectedOffsetMin: 10 },
      { code: 'RST-7B-3', stopSequence: 3, stopName: 'Financial District', lat: 17.4155, lng: 78.3400, expectedOffsetMin: 18 },
      { code: 'RST-7B-4', stopSequence: 4, stopName: OFFICE.name, lat: OFFICE.lat, lng: OFFICE.lng, expectedOffsetMin: 38 },
    ],
  },
];

const EMPLOYEES = [
  { employeeId: 'EMP-00421', name: 'Ravi Kumar', department: 'Engineering', shift: 'Morning 9am', route: 'RTE-3A', board: 'RST-3A-1', status: 'active' },
  { employeeId: 'EMP-00422', name: 'Sneha Reddy', department: 'Engineering', shift: 'Morning 9am', route: 'RTE-3A', board: 'RST-3A-2', status: 'active' },
  { employeeId: 'EMP-00423', name: 'Arjun Mehta', department: 'Finance', shift: 'Morning 9am', route: 'RTE-3A', board: 'RST-3A-3', status: 'active' },
  { employeeId: 'EMP-00424', name: 'Priya Nair', department: 'Human Resources', shift: 'Morning 9am', route: 'RTE-3A', board: 'RST-3A-4', status: 'active' },
  { employeeId: 'EMP-00425', name: 'Meera Joshi', department: 'Marketing', shift: 'Morning 9am', route: 'RTE-3A', board: 'RST-3A-1', status: 'active' },
  { employeeId: 'EMP-00426', name: 'Vikram Singh', department: 'Sales', shift: 'Morning 9am', route: 'RTE-7B', board: 'RST-7B-1', status: 'active' },
  { employeeId: 'EMP-00427', name: 'Divya Rao', department: 'Engineering', shift: 'Morning 9am', route: 'RTE-7B', board: 'RST-7B-2', status: 'active' },
  { employeeId: 'EMP-00428', name: 'Karthik Iyer', department: 'Operations', shift: 'Morning 9am', route: 'RTE-7B', board: 'RST-7B-3', status: 'active' },
  { employeeId: 'EMP-00429', name: 'Anita Desai', department: 'Finance', shift: 'Morning 9am', route: 'RTE-7B', board: 'RST-7B-1', status: 'active' },
  { employeeId: 'EMP-00430', name: 'Sanjay Gupta', department: 'Engineering', shift: 'Evening 6pm', route: 'RTE-3A', board: 'RST-3A-2', status: 'suspended' },
];

const DEVICES = [
  { code: 'DEV-3A', deviceName: 'Cleaner Phone – Route 3A', assignedRouteCode: 'RTE-3A', apiKey: 'demo-key-3A-2f9a7c' },
  { code: 'DEV-7B', deviceName: 'Cleaner Phone – Route 7B', assignedRouteCode: 'RTE-7B', apiKey: 'demo-key-7B-6b3e1d' },
];

async function upsert(Model, filter, doc) {
  const existing = await Model.findOne({ where: filter });
  if (existing) {
    return existing.update(doc);
  }
  return Model.create({ ...filter, ...doc });
}

async function ensureUsers() {
  const defs = [
    { code: 'USR-ADMIN', name: 'System Administrator', username: 'admin', email: 'admin@cutmap.ac.in', password: 'Admin@123', role: 'Super Admin' },
    { code: 'USR-TRANSPORT', name: 'Transport Manager', username: 'transport', email: 'transport@cutmap.ac.in', password: 'Transport@123', role: 'Transport Manager' },
  ];
  for (const d of defs) {
    const existing = await User.findOne({ where: { username: d.username } });
    if (existing) continue;
    await User.create({ ...d, provider: 'local', active: true }); // password hashed by pre-save hook
    logger.ok(`Created user ${d.username} / ${d.password} (${d.role})`);
  }
}

async function run() {
  await connectDB();
  logger.ok(`Connected to MySQL at ${config.mysqlHost}:${config.mysqlPort}/${config.mysqlDatabase}`);

  await ensureUsers();

  // Routes + stops
  for (const r of ROUTES) {
    const { stops, ...routeDoc } = r;
    await upsert(Route, { code: r.code }, { ...routeDoc, stopsCount: stops.length });
    for (const s of stops) {
      await upsert(RouteStop, { code: s.code }, {
        ...s, routeCode: r.code, routeNumber: r.routeNumber, geofenceRadiusM: 800, isActive: true,
      });
    }
    logger.info(`Route ${r.routeNumber} with ${stops.length} stops`);
  }

  // Employees + assignments + QR
  for (const e of EMPLOYEES) {
    const route = ROUTES.find((r) => r.code === e.route);
    const boardStop = route.stops.find((s) => s.code === e.board);
    const alightStop = route.stops[route.stops.length - 1];
    await upsert(Employee, { employeeId: e.employeeId }, {
      code: e.employeeId, employeeId: e.employeeId, name: e.name, department: e.department,
      shift: e.shift, status: e.status, designation: 'Associate',
      email: `${e.employeeId.toLowerCase()}@example.com`, homeStop: boardStop.stopName,
    });
    await upsert(RouteAssignment, { employeeId: e.employeeId, routeCode: e.route }, {
      employeeId: e.employeeId, employeeName: e.name, routeCode: e.route, routeNumber: route.routeNumber,
      direction: route.direction, boardStopCode: boardStop.code, boardStopName: boardStop.stopName,
      alightStopCode: alightStop.code, alightStopName: alightStop.stopName,
      effectiveFrom: '2026-01-01', isActive: true,
    });
    const employee = await Employee.findOne({ where: { employeeId: e.employeeId } });
    const hasActive = await QrCode.findOne({ where: { employeeId: e.employeeId, status: 'active' } });
    if (!hasActive) {
      await qrService.generateForEmployee(employee, 'USR-ADMIN');
    }
  }
  logger.info(`Seeded ${EMPLOYEES.length} employees with signed QR codes`);

  // Devices (store only the SHA-256 hash of the key)
  for (const d of DEVICES) {
    const route = ROUTES.find((r) => r.code === d.assignedRouteCode);
    await upsert(Device, { code: d.code }, {
      code: d.code, deviceName: d.deviceName, assignedRouteCode: d.assignedRouteCode,
      assignedRouteNumber: route ? route.routeNumber : '', apiKeyHash: sha256Hex(d.apiKey),
      apiKeyLast4: d.apiKey.slice(-4), platform: 'web', isActive: true,
      registeredBy: 'USR-ADMIN', registeredAt: new Date(),
    });
  }

  // Live vehicle positions (recent, so the Live Map shows buses immediately;
  // real positions are reported by scanner devices while a route is running).
  for (const r of ROUTES) {
    const midStop = r.stops[Math.min(2, r.stops.length - 1)];
    await upsert(VehiclePosition, { routeCode: r.code, vehicleCode: r.assignedVehicle }, {
      routeCode: r.code, routeNumber: r.routeNumber, vehicleCode: r.assignedVehicle,
      vehicleNumber: r.assignedVehicle, deviceCode: `DEV-${r.routeNumber}`,
      lat: midStop.lat, lng: midStop.lng, speed: 24, heading: 90, recordedAt: new Date(),
    });
  }
  logger.info(`Seeded ${ROUTES.length} live vehicle positions`);

  logger.ok('Transport QR module seeded.');
  console.log('\n  Demo scanner devices (enter these in the Scanner page):');
  for (const d of DEVICES) {
    console.log(`    • Device ID: ${d.code}   API key: ${d.apiKey}   (route ${d.assignedRouteCode})`);
  }
  console.log('\n  Demo QR to test scanning: employee EMP-00421 (Ravi Kumar).');
  console.log('  Admin login: admin / Admin@123     Manager: transport / Transport@123\n');

  await sequelize.close();
  process.exit(0);
}

run().catch(async (err) => {
  logger.error(`Seed failed: ${err.stack || err.message}`);
  try { await sequelize.close(); } catch (_) {}
  process.exit(1);
});
