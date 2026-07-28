// Transport (QR attendance & fleet) controller. Implements the SDD §5 API on
// the local Node/MySQL stack: scanning, offline batch, routes/stops/riders,
// live GPS, QR lifecycle, device management, and reports.
const { Op, Sequelize } = require('sequelize');
const config = require('../config/env');
const Employee = require('../models/Employee');
const QrCode = require('../models/QrCode');
const ScanEvent = require('../models/ScanEvent');
const Device = require('../models/Device');
const RouteStop = require('../models/RouteStop');
const RouteAssignment = require('../models/RouteAssignment');
const VehiclePosition = require('../models/VehiclePosition');
const Route = require('../models/Route');
const GpsLog = require('../models/GpsLog');

const qrService = require('../services/qrService');
const scanService = require('../services/scanService');
const { ok, created, fail, asyncHandler, httpError } = require('../utils/response');
const { nextCode } = require('../utils/codes');
const { sha256Hex, randomKey } = require('../utils/hash');
const { signDeviceToken } = require('../utils/deviceToken');
const { listQuery } = require('../utils/query');
const { audit } = require('../services/auditService');

const io = (req) => req.app && req.app.get('io');

function expiresInSeconds(spec) {
  const m = String(spec || '8h').match(/^(\d+)\s*([smhd])?$/i);
  if (!m) return 28800;
  const n = parseInt(m[1], 10);
  const unit = (m[2] || 's').toLowerCase();
  return n * ({ s: 1, m: 60, h: 3600, d: 86400 }[unit] || 1);
}

// ---------------------------------------------------------------------------
// Device authentication token (SDD §6.2): api_key -> short-lived device JWT.
// ---------------------------------------------------------------------------
const deviceToken = asyncHandler(async (req, res) => {
  const deviceId = req.body.device_id || req.body.deviceId;
  const apiKey = req.body.api_key || req.body.apiKey;
  if (!deviceId || !apiKey) return fail(res, 400, 'device_id and api_key are required');

  const device = await Device.findOne({ where: { code: deviceId } });
  if (!device || !device.isActive) return fail(res, 403, 'Device is not registered or has been deactivated');
  if (!device.apiKeyHash || device.apiKeyHash !== sha256Hex(apiKey)) {
    return fail(res, 401, 'Invalid device API key');
  }

  device.lastSeenAt = new Date();
  if (req.body.app_version) device.appVersion = String(req.body.app_version);
  await device.save();

  const token = signDeviceToken(device);
  return ok(res, {
    token,
    expires_in: expiresInSeconds(config.deviceJwtExpiresIn),
    device: { id: device.code, name: device.deviceName, route: device.assignedRouteCode },
  });
});

// ---------------------------------------------------------------------------
// Scanning
// ---------------------------------------------------------------------------
const scan = asyncHandler(async (req, res) => {
  const result = await scanService.processEvent(req.body, req.device, { io: io(req) });
  if (!result.ok) return res.status(result.httpStatus).json({ status: result.status, error: result.error });
  return res.status(result.httpStatus).json(result.response);
});

const scanBatch = asyncHandler(async (req, res) => {
  const events = Array.isArray(req.body.events) ? req.body.events : [];
  if (!events.length) return fail(res, 400, 'events[] is required');
  if (events.length > 500) return fail(res, 400, 'Batch too large — maximum 500 events');
  const out = await scanService.processBatch(events, req.device, { io: io(req) });
  return ok(res, out);
});

// ---------------------------------------------------------------------------
// Routes / stops / riders (device OR admin)
// ---------------------------------------------------------------------------
const listRoutes = asyncHandler(async (req, res) => {
  // A device only ever sees its assigned route.
  if (req.device) {
    const route = req.device.assignedRouteCode
      ? await Route.findOne({ where: { code: req.device.assignedRouteCode } })
      : null;
    return ok(res, route ? [route.toJSON()] : []);
  }
  const where = {};
  if (req.query.status) where.status = req.query.status;
  const routes = await Route.findAll({ where, order: [['routeNumber', 'ASC']] });
  return ok(res, routes.map((r) => r.toJSON()));
});

const routeStops = asyncHandler(async (req, res) => {
  const routeCode = req.params.id;
  const stops = await RouteStop.findAll({ where: { routeCode }, order: [['stopSequence', 'ASC']] });
  return ok(res, stops.map((s) => s.toJSON()));
});

const routeRiders = asyncHandler(async (req, res) => {
  const routeCode = req.params.id;
  const assigns = await RouteAssignment.findAll({
    where: { routeCode, isActive: true },
    order: [['employeeName', 'ASC']],
  });
  const ids = assigns.map((a) => a.employeeId);
  const employees = ids.length ? await Employee.findAll({ where: { employeeId: { [Op.in]: ids } } }) : [];
  const byId = new Map(employees.map((e) => [e.employeeId, e]));
  const riders = assigns.map((a) => {
    const e = byId.get(a.employeeId);
    return {
      employeeId: a.employeeId,
      name: a.employeeName || (e && e.name) || '',
      department: (e && e.department) || '',
      shift: (e && e.shift) || '',
      photoUrl: (e && e.photoUrl) || '',
      direction: a.direction,
      boardStopCode: a.boardStopCode,
      boardStopName: a.boardStopName,
      alightStopName: a.alightStopName,
      status: (e && e.status) || 'active',
    };
  });
  return ok(res, riders);
});

const onboard = asyncHandler(async (req, res) => {
  const routeCode = req.params.routeCode;
  const count = await scanService.onboardCount(routeCode);
  const route = await Route.findOne({ where: { code: routeCode } });
  const capacity = route ? route.capacity || route.seatingCapacity || 0 : 0;
  return ok(res, { routeCode, count, capacity });
});

// ---------------------------------------------------------------------------
// Live GPS
// ---------------------------------------------------------------------------
const vehiclePosition = asyncHandler(async (req, res) => {
  const device = req.device;
  const routeCode = device.assignedRouteCode || req.body.route_id || '';
  const vehicleCode = req.params.id || req.body.vehicle_id || '';
  const lat = Number(req.body.lat != null ? req.body.lat : (req.body.gps && req.body.gps.lat));
  const lng = Number(req.body.lng != null ? req.body.lng : (req.body.gps && req.body.gps.lng));
  if (Number.isNaN(lat) || Number.isNaN(lng)) return fail(res, 400, 'lat and lng are required');

  const route = routeCode ? await Route.findOne({ where: { code: routeCode } }) : null;
  const payload = {
    routeCode,
    routeNumber: route ? route.routeNumber : '',
    vehicleCode,
    vehicleNumber: route ? route.assignedVehicle : '',
    deviceCode: device.code,
    lat,
    lng,
    speed: Number(req.body.speed || 0),
    heading: Number(req.body.heading || 0),
    recordedAt: new Date(),
  };

  // Upsert the latest position for the route (one live marker per route).
  let pos = await VehiclePosition.findOne({ where: { routeCode: routeCode || '__none__', vehicleCode } });
  if (pos) {
    await pos.update(payload);
  } else {
    payload.code = await nextCode(VehiclePosition);
    pos = await VehiclePosition.create(payload);
  }

  // Keep a short history trail.
  GpsLog.create({
    code: await nextCode(GpsLog),
    vehicleCode,
    vehicleNumber: payload.vehicleNumber,
    latitude: lat,
    longitude: lng,
    speed: payload.speed,
    heading: payload.heading,
    timestamp: new Date(),
  }).catch(() => {});

  const socket = io(req);
  if (socket) socket.emit('transport:vehicle', payload);
  return ok(res, { recorded: true });
});

const liveVehicles = asyncHandler(async (req, res) => {
  const since = new Date(Date.now() - 15 * 60 * 1000); // last 15 min = "active"
  const positions = await VehiclePosition.findAll({
    where: { recordedAt: { [Op.gte]: since } },
    order: [['recordedAt', 'DESC']],
  });

  const rows = [];
  for (const p of positions) {
    const count = await scanService.onboardCount(p.routeCode);
    const obj = p.toJSON();
    obj.onboard = count;
    rows.push(obj);
  }
  return ok(res, rows);
});

// ---------------------------------------------------------------------------
// QR lifecycle
// ---------------------------------------------------------------------------
const qrList = asyncHandler(async (req, res) => {
  const result = await listQuery(QrCode, req.query, {
    searchFields: ['employeeId', 'employeeName', 'department'],
    filterFields: ['status', 'employeeId', 'printStatus'],
  });
  return ok(res, result.items, { total: result.total, page: result.page, limit: result.limit, pages: result.pages });
});

const qrGet = asyncHandler(async (req, res) => {
  const employeeId = req.params.employeeId;
  const employee = await Employee.findOne({ where: { employeeId } });
  const active = await QrCode.findOne({ where: { employeeId, status: 'active' } });
  const history = await QrCode.findAll({ where: { employeeId }, order: [['generatedAt', 'DESC']], limit: 20 });
  let image = '';
  if (active) image = await qrService.toDataUrl(active.payload);
  return ok(res, {
    employee: employee ? { employeeId: employee.employeeId, name: employee.name, department: employee.department, status: employee.status, photoUrl: employee.photoUrl } : null,
    active: active ? active.toJSON() : null,
    image,
    history: history.map((h) => h.toJSON()),
  });
});

const qrGenerate = asyncHandler(async (req, res) => {
  const employeeId = req.params.employeeId;
  const employee = await Employee.findOne({ where: { employeeId } });
  if (!employee) throw httpError(404, 'Employee not found');
  const actor = (req.user && req.user.sub) || '';
  const qr = await qrService.generateForEmployee(employee, actor);
  const image = await qrService.toDataUrl(qr.payload);
  audit(req, 'create', 'QrCode', qr.code, `generate for ${employeeId}`);
  const socket = io(req);
  if (socket) socket.emit('qr-codes:updated', qr.toJSON());
  return created(res, { qr: qr.toJSON(), image });
});

const qrRevoke = asyncHandler(async (req, res) => {
  const employeeId = req.params.employeeId;
  const reason = (req.body && req.body.reason) || 'unspecified';
  const actor = (req.user && req.user.sub) || '';
  const revoked = await qrService.revokeForEmployee(employeeId, actor, reason);
  if (!revoked) return fail(res, 404, 'No active QR code to revoke for this employee');
  audit(req, 'update', 'QrCode', revoked.code, `revoke (${reason})`);
  const socket = io(req);
  if (socket) {
    socket.emit('qr-codes:updated', revoked.toJSON());
    socket.emit('transport:qr-revoked', { employeeId, reason, revokedAt: revoked.revokedAt });
  }
  return ok(res, revoked.toJSON());
});

const qrImage = asyncHandler(async (req, res) => {
  const employeeId = String(req.params.employeeId).replace(/\.png$/i, '');
  const active = await QrCode.findOne({ where: { employeeId, status: 'active' } });
  if (!active) return fail(res, 404, 'No active QR code for this employee');
  if (active.printStatus !== 'printed') {
    active.printStatus = 'printed';
    active.save().catch(() => {});
  }
  const buffer = await qrService.toPngBuffer(active.payload, { width: 1024 });
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Content-Disposition', `inline; filename="QR-${employeeId}.png"`);
  return res.send(buffer);
});

// ---------------------------------------------------------------------------
// Device management
// ---------------------------------------------------------------------------
const devicesList = asyncHandler(async (req, res) => {
  const result = await listQuery(Device, req.query, {
    searchFields: ['deviceName', 'assignedRouteCode', 'assignedRouteNumber'],
    filterFields: ['platform', 'isActive', 'assignedRouteCode'],
  });
  return ok(res, result.items, { total: result.total, page: result.page, limit: result.limit, pages: result.pages });
});

const devicesRegister = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const routeCode = body.assignedRouteCode || body.route_id || '';
  const route = routeCode ? await Route.findOne({ where: { code: routeCode } }) : null;
  const apiKey = randomKey(24);
  const device = await Device.create({
    code: await nextCode(Device),
    deviceName: body.deviceName || body.device_name || 'Scanner device',
    assignedRouteCode: routeCode,
    assignedRouteNumber: route ? route.routeNumber : '',
    apiKeyHash: sha256Hex(apiKey),
    apiKeyLast4: apiKey.slice(-4),
    platform: body.platform || 'web',
    isActive: true,
    registeredBy: (req.user && req.user.sub) || '',
    registeredAt: new Date(),
  });
  audit(req, 'create', 'Device', device.code, 'register scanner device');
  const obj = device.toJSON();
  obj.apiKey = apiKey;
  obj.apiKeyOnce = apiKey;
  return created(res, obj);
});

const devicesRegenerateKey = asyncHandler(async (req, res) => {
  const device = await Device.findOne({ where: { code: req.params.id } });
  if (!device) return fail(res, 404, 'Device not found');
  const apiKey = randomKey(24);
  device.apiKeyHash = sha256Hex(apiKey);
  device.apiKeyLast4 = apiKey.slice(-4);
  device.isActive = true;
  await device.save();
  audit(req, 'update', 'Device', device.code, 'regenerate API key');
  const obj = device.toJSON();
  obj.apiKey = apiKey;
  obj.apiKeyOnce = apiKey;
  return ok(res, obj);
});

const devicesDeactivate = asyncHandler(async (req, res) => {
  const device = await Device.findOne({ where: { code: req.params.id } });
  if (!device) return fail(res, 404, 'Device not found');
  device.isActive = false;
  await device.save();
  audit(req, 'update', 'Device', device.code, 'deactivate');
  const socket = io(req);
  if (socket) socket.emit('devices:updated', device.toJSON());
  return ok(res, { id: device.code, deactivated: true });
});

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------
function dayRange(query) {
  const from = query.from ? new Date(query.from) : new Date(new Date().setHours(0, 0, 0, 0));
  const to = query.to ? new Date(query.to) : new Date();
  if (query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to)) to.setHours(23, 59, 59, 999);
  return { from, to };
}

function toCsv(rows, columns) {
  const esc = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map((c) => esc(c.label)).join(',');
  const body = rows.map((r) => columns.map((c) => esc(r[c.key])).join(',')).join('\n');
  return `${header}\n${body}\n`;
}

const reportsAttendance = asyncHandler(async (req, res) => {
  const { from, to } = dayRange(req.query);
  const q = { scannedAt: { [Op.gte]: from, [Op.lte]: to } };
  if (req.query.route) q.routeCode = req.query.route;
  if (req.query.department) q.department = req.query.department;
  if (req.query.employee) q.employeeId = req.query.employee;
  if (req.query.eventType) q.eventType = req.query.eventType;

  const events = await ScanEvent.findAll({ where: q, order: [['scannedAt', 'DESC']], limit: 5000 });
  const rows = events.map((e) => ({
    employeeId: e.employeeId,
    employeeName: e.employeeName,
    department: e.department,
    routeNumber: e.routeNumber || e.routeCode,
    stopName: e.stopName,
    eventType: e.eventType,
    scannedAt: e.scannedAt ? new Date(e.scannedAt).toISOString() : '',
    isValid: e.isValid ? 'valid' : 'flagged',
    offlineBatch: e.offlineBatch ? 'offline' : 'online',
  }));

  if (String(req.query.format).toLowerCase() === 'csv') {
    const csv = toCsv(rows, [
      { key: 'employeeId', label: 'Employee ID' },
      { key: 'employeeName', label: 'Name' },
      { key: 'department', label: 'Department' },
      { key: 'routeNumber', label: 'Route' },
      { key: 'stopName', label: 'Stop' },
      { key: 'eventType', label: 'Event' },
      { key: 'scannedAt', label: 'Scanned At (UTC)' },
      { key: 'isValid', label: 'Validity' },
      { key: 'offlineBatch', label: 'Source' },
    ]);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="attendance.csv"');
    return res.send(csv);
  }

  const summary = {
    total: rows.length,
    boards: rows.filter((r) => r.eventType === 'board').length,
    alights: rows.filter((r) => r.eventType === 'alight').length,
    flagged: rows.filter((r) => r.isValid === 'flagged').length,
    uniqueEmployees: new Set(rows.map((r) => r.employeeId)).size,
  };
  return ok(res, rows, { ...summary, from, to });
});

const reportsUtilisation = asyncHandler(async (req, res) => {
  const { from, to } = dayRange(req.query);
  const routes = await Route.findAll({ order: [['routeNumber', 'ASC']] });
  const out = [];
  for (const route of routes) {
    const base = { routeCode: route.code, scannedAt: { [Op.gte]: from, [Op.lte]: to } };
    const boards = await ScanEvent.count({ where: { ...base, eventType: 'board' } });
    const distinctRiders = await ScanEvent.findAll({
      attributes: [[Sequelize.fn('DISTINCT', Sequelize.col('employeeId')), 'employeeId']],
      where: { ...base, eventType: 'board' },
      raw: true,
    });

    if (!boards && !route.capacity) continue;
    const capacity = route.capacity || route.seatingCapacity || 0;
    out.push({
      routeCode: route.code,
      routeNumber: route.routeNumber,
      routeName: route.routeName || '',
      capacity,
      totalBoardings: boards,
      uniqueRiders: distinctRiders.length,
      utilisationPct: capacity ? Math.round((distinctRiders.length / capacity) * 100) : 0,
    });
  }
  return ok(res, out, { from, to });
});

// ---------------------------------------------------------------------------
// Dashboard summary for the QR module.
// ---------------------------------------------------------------------------
const summary = asyncHandler(async (req, res) => {
  const startToday = new Date(new Date().setHours(0, 0, 0, 0));
  const [employees, activeQrs, revokedQrs, devices, activeDevices, scansToday, flaggedToday, routes] = await Promise.all([
    Employee.count(),
    QrCode.count({ where: { status: 'active' } }),
    QrCode.count({ where: { status: 'revoked' } }),
    Device.count(),
    Device.count({ where: { isActive: true } }),
    ScanEvent.count({ where: { scannedAt: { [Op.gte]: startToday } } }),
    ScanEvent.count({ where: { scannedAt: { [Op.gte]: startToday }, isValid: false } }),
    Route.count(),
  ]);
  return ok(res, {
    employees,
    activeQrs,
    revokedQrs,
    devices,
    activeDevices,
    scansToday,
    flaggedToday,
    routes,
  });
});

module.exports = {
  deviceToken,
  scan,
  scanBatch,
  listRoutes,
  routeStops,
  routeRiders,
  onboard,
  vehiclePosition,
  liveVehicles,
  qrList,
  qrGet,
  qrGenerate,
  qrRevoke,
  qrImage,
  devicesList,
  devicesRegister,
  devicesRegenerateKey,
  devicesDeactivate,
  reportsAttendance,
  reportsUtilisation,
  summary,
};
