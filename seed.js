// ============================================================================
// seed.js — populate MongoDB from the real Centurion University transport
// spreadsheets (in Downloads) plus derived operational data.
//
//   node seed.js          upsert everything (idempotent; safe to re-run)
//   node seed.js --fresh  wipe the domain collections first, then import
//
// Reads: All Drivers Data.xlsx, Tranport - 02-07-2026.xlsx,
//        Transportation Module-CU.xlsx
// ============================================================================
const os = require('os');
const path = require('path');

const config = require('./backend/config/env');
const { connectDB, sequelize } = require('./backend/config/db');
const { models } = require('./backend/models');
const { parseWorkbooks } = require('./backend/utils/importExcel');
const { format } = require('./backend/utils/codes');
const { addDays, addMonths } = require('./backend/utils/dates');
const { ROLES } = require('./backend/utils/roles');
const { syncNotifications } = require('./backend/services/alertService');
const logger = require('./backend/utils/logger');

const FRESH = process.argv.includes('--fresh');
const SOURCE_DIR = process.env.SEED_SOURCE_DIR || path.join(os.homedir(), 'Downloads');
const SOURCE_DIR_ARG = process.argv.find((arg) => arg.startsWith('--source='));
const EFFECTIVE_SOURCE_DIR = SOURCE_DIR_ARG ? SOURCE_DIR_ARG.split('=')[1] : SOURCE_DIR;

const pad = (n, w = 3) => String(n).padStart(w, '0');
const pick = (arr, i) => arr[((i % arr.length) + arr.length) % arr.length];

// ---------------------------------------------------------------------------
// Synthetic-data pools (used only for records NOT present in the spreadsheets:
// maintenance, fuel, students, faculty, fees, trips, attendance, gps, expenses)
// ---------------------------------------------------------------------------
const WORKSHOPS = ['Sri Balaji Motors', 'Tata Authorized Service Vizag', 'Ashok Leyland Care', 'Eicher Service Point', 'Highway Auto Works', 'CUTM Campus Workshop'];
const TECHNICIANS = ['M. Rafi', 'J. Praveen', 'S. Imran', 'K. Nagraj', 'D. Bhaskar', 'T. Ramesh'];
const FUEL_STATIONS = ['HP Gajuwaka', 'IOCL NAD Junction', 'BPCL Anandapuram', 'Reliance Pendurthi', 'Shell Madhurawada'];
const WORK = ['General service & oil change', 'Brake pad replacement', 'Clutch overhaul', 'Suspension check', 'AC servicing', 'Tyre rotation & alignment', 'Battery replacement', 'Coolant flush'];
const EXP_CATS = ['Toll', 'Salary', 'Spare Parts', 'Cleaning', 'Miscellaneous'];
const FIRST = ['Aarav', 'Vivaan', 'Aditya', 'Sai', 'Rohit', 'Kiran', 'Priya', 'Sneha', 'Divya', 'Lakshmi', 'Ananya', 'Harsha', 'Teja', 'Naveen', 'Manoj', 'Swathi', 'Deepak', 'Ravi', 'Meghana', 'Nikhil', 'Pooja', 'Rahul', 'Sowmya', 'Vamsi', 'Yaswanth', 'Bhavana', 'Chaitanya', 'Durga', 'Gayatri', 'Karthik'];
const LAST = ['Kumar', 'Reddy', 'Naidu', 'Rao', 'Sharma', 'Varma', 'Patnaik', 'Das', 'Prasad', 'Sastry', 'Chowdary', 'Yadav', 'Babu', 'Raju', 'Gupta'];
const DEPTS = ['CSE', 'ECE', 'Mechanical', 'Civil', 'MBA', 'Agriculture', 'Pharmacy', 'B.Sc'];
const YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];

const nowYear = new Date().getFullYear();

function derive(base) {
  const { vehicles, drivers, routes, stoppages } = base;
  const out = { ...base };

  // ---- Driver license expiry (not in source; spread so some expire soon) ----
  const licSpread = [320, 15, -8, 210, 45, 120, 5, 400, 30, 180, 60, -20, 250, 90, 8, 160];
  let li = 0;
  for (const d of drivers) {
    if (d.licenseNumber) {
      d.licenseExpiry = addDays(pick(licSpread, li));
      d.emergencyContact = '9' + pad(400000000 + li * 375913, 9).slice(0, 9);
      li += 1;
    }
  }

  // ---- RC book expiry (long-dated) ----
  out.rcBook.forEach((rc, i) => {
    rc.issueDate = addMonths(-(24 + (i % 12)));
    rc.expiryDate = addDays(pick([1200, 300, 40, 1600, 900, 15, 2000, 500, 1100, 20, 800], i));
  });

  // ---- Insurance premium (not in source) ----
  out.insurance.forEach((ins, i) => {
    ins.premium = 18000 + (i % 8) * 4200;
    ins.startDate = addMonths(-(6 + (i % 6)));
  });

  // ---- Pollution issue dates ----
  out.pollution.forEach((p, i) => {
    p.issueDate = addMonths(-(4 + (i % 6)));
  });

  // ---- Fitness certificates (1 per vehicle) ----
  out.fitness = vehicles.map((v, i) => ({
    code: format('FIT', i + 1),
    vehicleCode: v.code,
    vehicleNumber: v.vehicleNumber,
    certificateNumber: `FC${pad(330000 + i * 61, 8)}`,
    issueDate: addMonths(-(8 + (i % 4))),
    expiryDate: addDays(pick([300, 45, 160, 20, 400, 9, 250, 130, 35, -10, 200, 80, 14, 350, 25, 190, 70, 5, 220, 110, 60], i)),
    status: 'Valid',
  }));

  // ---- Permits (1 per vehicle) ----
  out.permits = vehicles.map((v, i) => ({
    code: format('PMT', i + 1),
    vehicleCode: v.code,
    vehicleNumber: v.vehicleNumber,
    permitNumber: `AP/PMT/${pad(550000 + i * 73, 8)}`,
    permitType: i % 3 === 0 ? 'National Permit' : 'State Permit',
    state: 'Andhra Pradesh',
    issueDate: addMonths(-(10 + (i % 3))),
    expiryDate: addDays(pick([400, 250, 30, 120, 12, 300, -7, 90, 200, 22, 160, 45, 320, 8, 280, 60, 140, 5, 210, 100, 35], i)),
  }));

  // ---- Maintenance (2 per vehicle) ----
  out.maintenance = [];
  let mSeq = 0;
  vehicles.forEach((v, vi) => {
    for (let k = 0; k < 2; k++) {
      mSeq += 1;
      const parts = 3000 + ((vi * 7 + k * 11) % 9) * 1500;
      const labour = 1200 + ((vi + k) % 6) * 600;
      out.maintenance.push({
        code: format('MNT', mSeq),
        vehicleCode: v.code,
        vehicleNumber: v.vehicleNumber,
        serviceDate: addMonths(k === 0 ? -(2 + (vi % 6)) : -(7 + (vi % 5))),
        description: pick(WORK, vi + k),
        workshop: pick(WORKSHOPS, vi + k),
        parts,
        labour,
        totalCost: parts + labour,
        nextService: addDays(pick([25, -6, 60, 12, 120, -15, 45, 90, 8, 200, 30], vi + k)),
        technician: pick(TECHNICIANS, vi),
        category: v.vehicleType,
        status: 'Completed',
      });
    }
  });

  // ---- Fuel (3 per vehicle, recent months) ----
  out.fuel = [];
  let fSeq = 0;
  vehicles.forEach((v, vi) => {
    for (let k = 0; k < 3; k++) {
      fSeq += 1;
      const qty = v.vehicleType === 'HMV' ? 55 + ((vi + k) % 5) * 8 : 22 + ((vi + k) % 4) * 5;
      const price = v.fuelType === 'CNG' ? 82.3 : 94.7;
      const mileage = v.vehicleType === 'HMV' ? 4.2 + ((vi + k) % 3) * 0.3 : 9.5 + ((vi + k) % 4) * 0.6;
      out.fuel.push({
        code: format('FUE', fSeq),
        vehicleCode: v.code,
        vehicleNumber: v.vehicleNumber,
        fuelDate: addMonths(-(k + (vi % 2))),
        quantity: +qty.toFixed(1),
        mileage: +mileage.toFixed(1),
        price,
        amount: +(qty * price).toFixed(2),
        fuelStation: pick(FUEL_STATIONS, vi + k),
        odometer: 45000 + vi * 3200 + k * 1800,
      });
    }
  });

  // ---- Expenses (2 per vehicle) ----
  out.expenses = [];
  let eSeq = 0;
  vehicles.forEach((v, vi) => {
    for (let k = 0; k < 2; k++) {
      eSeq += 1;
      out.expenses.push({
        code: format('EXP', eSeq),
        expenseDate: addMonths(-(k + (vi % 3))),
        category: pick(EXP_CATS, vi + k),
        vehicleCode: v.code,
        vehicleNumber: v.vehicleNumber,
        description: `${pick(EXP_CATS, vi + k)} charge for ${v.vehicleNumber}`,
        amount: 800 + ((vi + k) % 10) * 450,
        paidTo: pick(WORKSHOPS, vi),
        mode: pick(['Cash', 'UPI', 'Bank Transfer'], vi + k),
      });
    }
  });

  // ---- Students (per route), Faculty, Fees, Attendance ----
  out.students = [];
  out.faculty = [];
  out.transportFees = [];
  const routeStops = {};
  for (const s of stoppages) {
    (routeStops[s.routeNumber] = routeStops[s.routeNumber] || []).push(s.stopName);
  }
  let stuSeq = 0;
  let facSeq = 0;
  let feeSeq = 0;
  routes.forEach((r, ri) => {
    const count = Math.max(6, Math.min(16, Math.round((r.seatingCapacity || 40) * 0.28)));
    const stops = (routeStops[r.routeNumber] || []).filter((n) => !/campus/i.test(n));
    for (let k = 0; k < count; k++) {
      stuSeq += 1;
      const name = `${pick(FIRST, stuSeq * 3)} ${pick(LAST, stuSeq * 5)}`;
      const feeStatus = pick(['Paid', 'Paid', 'Pending', 'Partial'], stuSeq);
      const stop = stops.length ? pick(stops, k) : r.source;
      out.students.push({
        code: format('STU', stuSeq),
        name,
        rollNumber: `CU26${pad(stuSeq, 4)}`,
        course: pick(['B.Tech', 'BBA', 'B.Sc', 'B.Pharm', 'Diploma'], stuSeq),
        department: pick(DEPTS, stuSeq),
        year: pick(YEARS, stuSeq),
        gender: stuSeq % 2 ? 'Male' : 'Female',
        mobile: '9' + pad(100000000 + stuSeq * 811, 9).slice(0, 9),
        email: `${name.toLowerCase().replace(/[^a-z]/g, '.')}${stuSeq}@cutmap.ac.in`,
        routeCode: r.code,
        route: r.routeNumber,
        stopName: stop,
        boardingPoint: stop,
        feeStatus,
        status: 'Active',
      });
      // fee ledger
      feeSeq += 1;
      const amount = r.fee || 39000;
      const paid = feeStatus === 'Paid' ? amount : feeStatus === 'Partial' ? Math.round(amount / 2) : 0;
      out.transportFees.push({
        code: format('FEE', feeSeq),
        studentCode: format('STU', stuSeq),
        studentName: name,
        routeCode: r.code,
        route: r.routeNumber,
        academicYear: '2026-27',
        amount,
        paidAmount: paid,
        dueAmount: amount - paid,
        status: feeStatus,
        paymentDate: paid ? addDays(-(10 + (stuSeq % 60))) : '',
        receiptNumber: paid ? `RCPT${pad(1000 + feeSeq, 5)}` : '',
      });
    }
    // faculty (2 per route)
    for (let k = 0; k < 2; k++) {
      facSeq += 1;
      const fname = `${pick(FIRST, facSeq * 7 + 3)} ${pick(LAST, facSeq * 2 + 1)}`;
      out.faculty.push({
        code: format('FAC', facSeq),
        name: fname,
        employeeId: `EMPFAC${pad(facSeq, 4)}`,
        department: pick(DEPTS, facSeq),
        designation: pick(['Assistant Professor', 'Associate Professor', 'Professor', 'Lab Assistant'], facSeq),
        mobile: '9' + pad(200000000 + facSeq * 913, 9).slice(0, 9),
        email: `faculty${facSeq}@cutmap.ac.in`,
        routeCode: r.code,
        route: r.routeNumber,
        stopName: (routeStops[r.routeNumber] || [r.source])[k] || r.source,
        status: 'Active',
      });
    }
  });

  // ---- Trips (today morning+evening + last 4 days morning) + Attendance ----
  out.trips = [];
  out.attendance = [];
  let tSeq = 0;
  let aSeq = 0;
  const today = addDays(0);
  routes.forEach((r) => {
    const shifts = [
      { day: 0, shift: 'Morning', start: '07:00', end: '09:00', status: 'Completed' },
      { day: 0, shift: 'Evening', start: '16:30', end: '18:30', status: 'Scheduled' },
    ];
    for (let d = 1; d <= 4; d++) shifts.push({ day: -d, shift: 'Morning', start: '07:00', end: '09:00', status: 'Completed' });
    shifts.forEach((s) => {
      tSeq += 1;
      const tripCode = format('TRP', tSeq);
      const routeStudents = out.students.filter((st) => st.routeCode === r.code);
      out.trips.push({
        code: tripCode,
        tripDate: addDays(s.day),
        routeCode: r.code,
        routeNumber: r.routeNumber,
        vehicleCode: r.assignedVehicleCode,
        vehicleNumber: r.assignedVehicle,
        driverCode: r.assignedDriverCode,
        driver: r.assignedDriver,
        shift: s.shift,
        startTime: s.start,
        endTime: s.end,
        studentsCount: routeStudents.length,
        status: s.status,
        remarks: '',
      });
      // Attendance only for today's completed morning trip
      if (s.day === 0 && s.shift === 'Morning') {
        routeStudents.forEach((st, idx) => {
          aSeq += 1;
          out.attendance.push({
            code: format('ATT', aSeq),
            date: today,
            tripCode,
            routeCode: r.code,
            routeNumber: r.routeNumber,
            studentCode: st.code,
            studentName: st.name,
            status: idx % 7 === 0 ? 'Absent' : 'Present',
            boardedAt: idx % 7 === 0 ? '' : '07:' + pad((idx * 3) % 60, 2),
          });
        });
      }
    });
  });

  // ---- Vehicle assignments (current, per route bus) ----
  out.vehicleAssignments = routes
    .filter((r) => r.assignedVehicleCode)
    .map((r, i) => ({
      code: format('ASG', i + 1),
      vehicleCode: r.assignedVehicleCode,
      vehicleNumber: r.assignedVehicle,
      driverCode: r.assignedDriverCode,
      driver: r.assignedDriver,
      routeCode: r.code,
      routeNumber: r.routeNumber,
      fromDate: addMonths(-6),
      toDate: '',
      status: 'Active',
    }));

  // ---- GPS logs (3 recent points per route bus) ----
  out.gpsLogs = [];
  let gSeq = 0;
  stoppages
    .filter((s) => s.stopNumber <= 3)
    .forEach((s) => {
      gSeq += 1;
      const veh = vehicles.find((v) => v.assignedRouteCode === s.routeCode);
      if (!veh) return;
      out.gpsLogs.push({
        code: format('GPS', gSeq),
        vehicleCode: veh.code,
        vehicleNumber: veh.vehicleNumber,
        latitude: s.latitude,
        longitude: s.longitude,
        speed: 20 + (gSeq % 5) * 8,
        heading: (gSeq * 37) % 360,
        timestamp: new Date(Date.now() - gSeq * 60000),
      });
    });

  return out;
}

// ---------------------------------------------------------------------------
function buildRoles() {
  return [
    { code: 'ROL-001', name: ROLES.ADMIN, description: 'Full system access: users, settings, audit, all modules.', permissions: ['*'] },
    { code: 'ROL-002', name: ROLES.MANAGER, description: 'Manage fleet, drivers, routes, documents, reports.', permissions: ['read', 'write'] },
    { code: 'ROL-003', name: ROLES.FACULTY, description: 'View transport info, routes, schedules.', permissions: ['read'] },
    { code: 'ROL-004', name: ROLES.DRIVER, description: 'View assigned vehicle, route and trips.', permissions: ['read'] },
    { code: 'ROL-005', name: ROLES.STUDENT, description: 'View routes, stops, fees and notifications.', permissions: ['read'] },
  ];
}

function buildSettings() {
  return [
    { key: 'org.name', value: 'Centurion University of Technology and Management', group: 'general', label: 'Organisation' },
    { key: 'org.campus', value: 'Visakhapatnam / Vizianagaram, Andhra Pradesh', group: 'general', label: 'Campus' },
    { key: 'transport.academicYear', value: '2026-27', group: 'transport', label: 'Academic Year' },
    { key: 'transport.busCount', value: 11, group: 'transport', label: 'Route Buses' },
    { key: 'transport.partialPayments', value: 'No', group: 'fees', label: 'Partial Payments Accepted' },
    { key: 'transport.paymentMode', value: 'Single time payment', group: 'fees', label: 'Payment Mode' },
    { key: 'transport.concession', value: 'No', group: 'fees', label: 'Student Concession' },
    { key: 'transport.busPass', value: 'Issued once total fees is paid', group: 'fees', label: 'Bus Pass Policy' },
    { key: 'alerts.expiryWindowDays', value: 45, group: 'alerts', label: 'Expiry Alert Window (days)' },
  ].map((s, i) => ({ code: format('SET', i + 1), ...s, description: s.label }));
}

function buildUsers(drivers) {
  const driverUser = drivers.find((d) => /driver/i.test(d.designation)) || {};
  return [
    { code: 'USR-001', name: 'System Administrator', username: 'admin', email: 'admin@cutmap.ac.in', password: 'Admin@123', role: ROLES.ADMIN },
    { code: 'USR-002', name: 'Transport Manager', username: 'transport', email: 'transport@cutmap.ac.in', password: 'Transport@123', role: ROLES.MANAGER },
    { code: 'USR-003', name: 'Faculty User', username: 'faculty', email: 'faculty@cutmap.ac.in', password: 'Faculty@123', role: ROLES.FACULTY },
    { code: 'USR-004', name: driverUser.name || 'Driver User', username: 'driver', email: 'driver@cutmap.ac.in', password: 'Driver@123', role: ROLES.DRIVER },
    { code: 'USR-005', name: 'Student User', username: 'student', email: 'student@cutmap.ac.in', password: 'Student@123', role: ROLES.STUDENT },
  ];
}

// ---------------------------------------------------------------------------
async function upsert(Model, docs, label) {
  if (!docs || !docs.length) return 0;
  for (const d of docs) {
    await Model.upsert(d);
  }
  logger.ok(`${label.padEnd(20)} ${docs.length}`);
  return docs.length;
}

async function upsertUsers(users) {
  for (const u of users) {
    let doc = await models.User.findOne({ where: { username: u.username } });
    if (!doc) doc = models.User.build({ code: u.code, username: u.username });
    doc.name = u.name;
    doc.email = u.email;
    doc.role = u.role;
    doc.provider = 'local';
    doc.active = true;
    doc.password = u.password; // hashed by pre-save hook
    await doc.save();
  }
  logger.ok(`${'users'.padEnd(20)} ${users.length}`);
}

const DOMAIN_COLLECTIONS = [
  'Vehicle', 'Driver', 'Route', 'Stoppage', 'Insurance', 'Pollution', 'RcBook',
  'Fitness', 'Permit', 'Maintenance', 'Fuel', 'Expense', 'Student', 'Faculty',
  'TransportFee', 'Trip', 'Attendance', 'VehicleAssignment', 'GpsLog', 'Role',
  'Setting', 'Notification',
];

async function main() {
  logger.info(`Seeding from: ${EFFECTIVE_SOURCE_DIR}`);
  await connectDB();
  await sequelize.sync({ alter: false });

  if (FRESH) {
    logger.warn('--fresh: clearing domain collections (users are preserved & upserted)');
    for (const name of DOMAIN_COLLECTIONS) await models[name].destroy({ where: {} });
    await models.AuditLog.destroy({ where: {} });
  }

  let base;
  try {
    base = parseWorkbooks(EFFECTIVE_SOURCE_DIR);
  } catch (e) {
    logger.error(`Could not read the Excel files in ${EFFECTIVE_SOURCE_DIR}: ${e.message}`);
    logger.error('Ensure these files exist: All Drivers Data.xlsx, Tranport - 02-07-2026.xlsx, Transportation Module-CU.xlsx');
    logger.error(`Set SEED_SOURCE_DIR to the folder that contains those files, for example: set SEED_SOURCE_DIR=C:\\Users\\YourName\\Downloads`);
    process.exit(1);
  }

  const data = derive(base);

  logger.info('Upserting collections...');
  await upsert(models.Vehicle, data.vehicles, 'vehicles');
  await upsert(models.Driver, data.drivers, 'drivers');
  await upsert(models.Route, data.routes, 'routes');
  await upsert(models.Stoppage, data.stoppages, 'stoppages');
  await upsert(models.Insurance, data.insurance, 'insurance');
  await upsert(models.Pollution, data.pollution, 'pollution');
  await upsert(models.RcBook, data.rcBook, 'rc_book');
  await upsert(models.Fitness, data.fitness, 'fitness');
  await upsert(models.Permit, data.permits, 'permits');
  await upsert(models.Maintenance, data.maintenance, 'maintenance');
  await upsert(models.Fuel, data.fuel, 'fuel');
  await upsert(models.Expense, data.expenses, 'expenses');
  await upsert(models.Student, data.students, 'students');
  await upsert(models.Faculty, data.faculty, 'faculty');
  await upsert(models.TransportFee, data.transportFees, 'transport_fees');
  await upsert(models.Trip, data.trips, 'trips');
  await upsert(models.Attendance, data.attendance, 'attendance');
  await upsert(models.VehicleAssignment, data.vehicleAssignments, 'vehicle_assignments');
  await upsert(models.GpsLog, data.gpsLogs, 'gps_logs');
  await upsert(models.Role, buildRoles(), 'roles');
  await upsert(models.Setting, buildSettings(), 'settings');
  await upsertUsers(buildUsers(data.drivers));

  logger.info('Generating expiry notifications...');
  const n = await syncNotifications();
  logger.ok(`${'notifications'.padEnd(20)} ${n}`);

  logger.ok('Seed complete.');
  logger.info('Default logins:  admin/Admin@123 · transport/Transport@123 · faculty/Faculty@123 · driver/Driver@123 · student/Student@123');
  await sequelize.close();
  process.exit(0);
}

main().catch(async (err) => {
  logger.error(err.stack || err.message);
  try { await sequelize.close(); } catch (_) {}
  process.exit(1);
});
