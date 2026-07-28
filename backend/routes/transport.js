// Transport (QR attendance & fleet) API — mounted at /api/transport.
// Mirrors the SDD §5 endpoint design on the local Node/Mongo stack.
const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { requireDevice, combinedAuth } = require('../middleware/deviceAuth');
const { WRITE_ROLES } = require('../utils/roles');
const t = require('../controllers/transportController');

// ---- Device authentication (public: exchanges API key for a device JWT) ----
router.post('/auth/device-token', t.deviceToken);

// ---- Scanning (device token required) ----
router.post('/scan', requireDevice, t.scan);
router.post('/scan/batch', requireDevice, t.scanBatch);

// ---- Routes / stops / riders / onboard (device OR admin) ----
router.get('/routes', combinedAuth, t.listRoutes);
router.get('/routes/:id/stops', combinedAuth, t.routeStops);
router.get('/routes/:id/riders', combinedAuth, t.routeRiders);
router.get('/onboard/:routeCode', combinedAuth, t.onboard);

// ---- Live GPS ----
router.post('/vehicles/:id/position', requireDevice, t.vehiclePosition);
router.get('/vehicles/live', requireAuth, t.liveVehicles);

// ---- QR lifecycle (admin) ----
router.get('/qr-codes', requireAuth, t.qrList);
router.get('/qr-codes/:employeeId/image', requireAuth, t.qrImage);
router.get('/qr-codes/:employeeId', requireAuth, t.qrGet);
router.post('/qr-codes/:employeeId/generate', requireAuth, requireRole(...WRITE_ROLES), t.qrGenerate);
router.post('/qr-codes/:employeeId/revoke', requireAuth, requireRole(...WRITE_ROLES), t.qrRevoke);

// ---- Scanner device management (admin) ----
router.get('/devices', requireAuth, t.devicesList);
router.post('/devices', requireAuth, requireRole(...WRITE_ROLES), t.devicesRegister);
router.post('/devices/:id/regenerate-key', requireAuth, requireRole(...WRITE_ROLES), t.devicesRegenerateKey);
router.delete('/devices/:id', requireAuth, requireRole(...WRITE_ROLES), t.devicesDeactivate);

// ---- Reports & summary (admin) ----
router.get('/reports/attendance', requireAuth, t.reportsAttendance);
router.get('/reports/utilisation', requireAuth, t.reportsUtilisation);
router.get('/summary', requireAuth, t.summary);

module.exports = router;
