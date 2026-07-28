// ScanService — the core scan validation pipeline (SDD §4.2.2).
// Steps: idempotent dedup -> HMAC verify -> revocation gate -> employee status
// -> route-assignment -> time-window dedup -> geofence -> persist -> publish.
const { Op } = require('sequelize');
const config = require('../config/env');
const Employee = require('../models/Employee');
const QrCode = require('../models/QrCode');
const ScanEvent = require('../models/ScanEvent');
const RouteStop = require('../models/RouteStop');
const RouteAssignment = require('../models/RouteAssignment');
const Route = require('../models/Route');
const Notification = require('../models/Notification');
const { nextCode } = require('../utils/codes');
const { haversineMeters } = require('../utils/geo');
const { verifySignature } = require('./qrService');

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function emit(io, event, payload) {
  if (io) io.emit(event, payload);
}

async function createNotification(io, { title, message, severity = 'info', entity = '', link = '' }) {
  try {
    const doc = await Notification.create({
      code: await nextCode(Notification),
      title,
      message,
      type: 'transport',
      severity,
      read: false,
      date: new Date(),
      entity,
      link,
    });
    emit(io, 'notifications:synced', { count: 1 });
    emit(io, 'transport:notification', doc.toJSON ? doc.toJSON() : doc);
    return doc;
  } catch (_) {
    return null;
  }
}

// Distinct riders currently onboard a route today = valid boards - valid alights.
async function onboardCount(routeCode) {
  if (!routeCode) return 0;
  const since = startOfToday();
  const [boards, alights] = await Promise.all([
    ScanEvent.count({ where: { routeCode, eventType: 'board', isValid: true, scannedAt: { [Op.gte]: since } } }),
    ScanEvent.count({ where: { routeCode, eventType: 'alight', isValid: true, scannedAt: { [Op.gte]: since } } }),
  ]);
  return Math.max(0, boards - alights);
}

function feedRow(doc) {
  return {
    id: doc.code,
    eventId: doc.eventId,
    employeeId: doc.employeeId,
    employeeName: doc.employeeName,
    department: doc.department,
    routeCode: doc.routeCode,
    routeNumber: doc.routeNumber,
    stopCode: doc.stopCode,
    stopName: doc.stopName,
    eventType: doc.eventType,
    scannedAt: doc.scannedAt,
    receivedAt: doc.receivedAt,
    isValid: doc.isValid,
    invalidReason: doc.invalidReason,
    offlineBatch: doc.offlineBatch,
    deviceCode: doc.deviceCode,
  };
}

function employeeDisplay(emp) {
  return {
    employee_id: emp.employeeId,
    name: emp.name,
    photo_url: emp.photoUrl || '',
    department: emp.department || '',
    shift: emp.shift || '',
  };
}

async function duplicateResult(existing) {
  const count = await onboardCount(existing.routeCode);
  const route = existing.routeCode ? await Route.findOne({ where: { code: existing.routeCode } }) : null;
  const capacity = route ? route.capacity || route.seatingCapacity || 0 : 0;
  return {
    ok: true,
    httpStatus: 200,
    status: 'duplicate',
    event: existing,
    response: {
      status: 'duplicate',
      event_id: existing.eventId,
      employee: {
        employee_id: existing.employeeId,
        name: existing.employeeName,
        department: existing.department,
      },
      event_type: existing.eventType,
      is_valid: existing.isValid,
      vehicle_count: count,
      vehicle_capacity: capacity,
    },
  };
}

// Process a single scan payload. `device` is the authenticated req.device.
async function processEvent(payload = {}, device = null, { io = null } = {}) {
  const eventId = payload.event_id || payload.eventId;
  const employeeId = payload.employee_id || payload.employeeId;
  const qrSig = payload.qr_signature || payload.sig;
  const eventType = payload.event_type || payload.eventType || 'board';
  const payloadVersion = Number(payload.v || payload.payload_version || 1);
  const routeCode = payload.route_id || payload.routeCode || (device && device.assignedRouteCode) || '';
  const stopCode = payload.stop_id || payload.stopCode || '';
  const gps = payload.gps || {};
  const rawLat = gps.lat !== undefined ? gps.lat : payload.scan_lat;
  const rawLng = gps.lng !== undefined ? gps.lng : payload.scan_lng;
  const scannedAt = payload.scanned_at ? new Date(payload.scanned_at) : new Date();
  const offlineBatch = Boolean(payload.offline_batch || payload.offlineBatch);
  const deviceCode = device ? device.code : payload.device_id || '';

  // 0. Required fields.
  if (!eventId || !employeeId || !qrSig) {
    return { ok: false, httpStatus: 400, status: 'bad_request', error: 'event_id, employee_id and qr_signature are required' };
  }

  // 1. Idempotent de-duplication by client event_id.
  const existing = await ScanEvent.findOne({ where: { eventId } });
  if (existing) return duplicateResult(existing);

  // 2. HMAC signature authenticity.
  if (!verifySignature(payloadVersion, employeeId, qrSig)) {
    await createNotification(io, {
      title: 'Invalid QR scan attempt',
      message: `Invalid QR signature for ${employeeId}${routeCode ? ' on route ' + routeCode : ''}${stopCode ? ' at ' + stopCode : ''}`,
      severity: 'warning',
      entity: routeCode,
    });
    emit(io, 'transport:invalid', { employeeId, routeCode, stopCode, reason: 'invalid_signature', at: new Date() });
    return { ok: false, httpStatus: 401, status: 'invalid_signature', error: 'QR signature is invalid' };
  }

  // 3. Revocation gate.
  const activeQr = await QrCode.findOne({ where: { employeeId, status: 'active' } });
  if (!activeQr) {
    emit(io, 'transport:invalid', { employeeId, routeCode, stopCode, reason: 'revoked', at: new Date() });
    return { ok: false, httpStatus: 401, status: 'revoked', error: 'QR code has been revoked or was never issued' };
  }

  // 4. Employee status.
  const employee = await Employee.findOne({ where: { employeeId } });
  if (!employee) return { ok: false, httpStatus: 404, status: 'employee_not_found', error: 'Employee not found in HR master' };
  if (String(employee.status).toLowerCase() !== 'active') {
    return { ok: false, httpStatus: 422, status: 'employee_inactive', error: `Employee is ${employee.status}` };
  }

  // 5. Route assignment.
  if (routeCode) {
    const totalAssign = await RouteAssignment.count({ where: { employeeId, isActive: true } });
    if (totalAssign > 0) {
      const onThisRoute = await RouteAssignment.count({ where: { employeeId, routeCode, isActive: true } });
      if (!onThisRoute) {
        return { ok: false, httpStatus: 422, status: 'not_assigned', error: 'Employee is not assigned to this route' };
      }
    }
  }

  // 6. Time-window de-duplication.
  const windowMs = config.scanDedupWindowMin * 60 * 1000;
  const recent = await ScanEvent.findOne({
    where: {
      employeeId,
      routeCode,
      eventType,
      scannedAt: { [Op.gte]: new Date(Date.now() - windowMs) },
    },
  });
  if (recent) return duplicateResult(recent);

  // Fetch route + stop context.
  const [route, stop] = await Promise.all([
    routeCode ? Route.findOne({ where: { code: routeCode } }) : null,
    stopCode ? RouteStop.findOne({ where: { code: stopCode } }) : null,
  ]);

  // 7. Geofence.
  let isValid = true;
  let invalidReason = '';
  let distanceM = null;
  const hasGps =
    rawLat !== undefined && rawLat !== null && rawLng !== undefined && rawLng !== null && !(Number(rawLat) === 0 && Number(rawLng) === 0);
  if (hasGps && stop && stop.lat && stop.lng) {
    distanceM = Math.round(haversineMeters(Number(rawLat), Number(rawLng), stop.lat, stop.lng));
    const radius = stop.geofenceRadiusM || config.geofenceRadiusM;
    if (distanceM > radius) {
      isValid = false;
      invalidReason = `geofence_exceeded:${distanceM}m>${radius}m`;
    }
  }

  // 8. Persist.
  const doc = await ScanEvent.create({
    code: await nextCode(ScanEvent),
    eventId,
    employeeId,
    employeeName: employee.name,
    department: employee.department || '',
    qrCode: activeQr.code,
    deviceCode,
    routeCode,
    routeNumber: route ? route.routeNumber : '',
    stopCode,
    stopName: stop ? stop.stopName : '',
    eventType,
    scanLat: hasGps ? Number(rawLat) : null,
    scanLng: hasGps ? Number(rawLng) : null,
    scannedAt,
    receivedAt: new Date(),
    offlineBatch,
    isValid,
    invalidReason,
    distanceM,
    rawPayload: payload,
  });

  // 9. Live onboard count + capacity.
  const count = await onboardCount(routeCode);
  const capacity = route ? route.capacity || route.seatingCapacity || 0 : 0;

  // 10. Publish to dashboards + alerts.
  emit(io, 'transport:scan', feedRow(doc));
  if (capacity && count > capacity) {
    await createNotification(io, {
      title: `Route ${route.routeNumber || routeCode} overloaded`,
      message: `${count}/${capacity} passengers onboard on route ${route.routeNumber || routeCode}`,
      severity: 'warning',
      entity: routeCode,
    });
    emit(io, 'transport:overload', { routeCode, count, capacity });
  }
  if (!isValid) {
    await createNotification(io, {
      title: 'Scan flagged for review',
      message: `${employee.name} (${employeeId}) scanned ${distanceM}m from ${stop ? stop.stopName : 'stop'} on route ${route ? route.routeNumber || routeCode : routeCode}`,
      severity: 'warning',
      entity: routeCode,
    });
  }

  return {
    ok: true,
    httpStatus: 201,
    status: 'ok',
    event: doc,
    response: {
      status: isValid ? 'ok' : 'flagged',
      event_id: eventId,
      employee: employeeDisplay(employee),
      event_type: eventType,
      is_valid: isValid,
      vehicle_count: count,
      vehicle_capacity: capacity,
    },
  };
}

async function processBatch(events = [], device = null, { io = null } = {}) {
  const results = [];
  for (const ev of events) {
    const r = await processEvent(ev, device, { io });
    results.push({ event_id: ev.event_id || ev.eventId, status: r.status, is_valid: r.event ? r.event.isValid : undefined });
  }
  return { processed: results.length, results };
}

module.exports = { processEvent, processBatch, onboardCount };
