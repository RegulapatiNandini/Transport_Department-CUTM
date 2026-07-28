// Device authentication for the scanner endpoints. A device presents its
// short-lived JWT (obtained from /transport/auth/device-token). We verify it,
// confirm the device is still registered & active, and attach req.device.
//
// `combinedAuth` accepts EITHER a user session token OR a device token, used by
// read endpoints (routes/stops/riders) that both the admin UI and the scanner
// need. `requireDevice` is strict device-only (scan submission, GPS pings).
const { verifyToken } = require('../utils/token');
const { verifyDeviceToken } = require('../utils/deviceToken');
const Device = require('../models/Device');

function extractToken(req) {
  const header = req.headers.authorization || '';
  const m = header.match(/^Bearer\s+(.+)$/i);
  if (m) return m[1];
  if (req.cookies && req.cookies.erp_token) return req.cookies.erp_token;
  return null;
}

async function loadActiveDevice(deviceCode) {
  const device = await Device.findOne({ where: { code: deviceCode } });
  if (!device || !device.isActive) return null;
  return device;
}

function touchLastSeen(device, req) {
  device.lastSeenAt = new Date();
  if (req.body && req.body.app_version) device.appVersion = String(req.body.app_version);
  device.save().catch(() => {});
}

// Strict: request must carry a valid device token for an active device.
async function requireDevice(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) return res.status(401).json({ error: 'Device authentication required' });
    let decoded;
    try {
      decoded = verifyDeviceToken(token);
    } catch (_) {
      return res.status(401).json({ error: 'Invalid or expired device token' });
    }
    const device = await loadActiveDevice(decoded.sub);
    if (!device) return res.status(403).json({ error: 'Device is not registered or has been deactivated' });
    req.device = device;
    touchLastSeen(device, req);
    return next();
  } catch (err) {
    return next(err);
  }
}

// Lenient: a user session token OR a device token is accepted.
async function combinedAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) return res.status(401).json({ error: 'Authentication required' });

    // Try a user session token first.
    try {
      req.user = verifyToken(token);
      return next();
    } catch (_) {
      /* fall through to device */
    }

    // Then a device token.
    try {
      const decoded = verifyDeviceToken(token);
      const device = await loadActiveDevice(decoded.sub);
      if (!device) return res.status(403).json({ error: 'Device is not registered or has been deactivated' });
      req.device = device;
      touchLastSeen(device, req);
      return next();
    } catch (_) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
  } catch (err) {
    return next(err);
  }
}

module.exports = { requireDevice, combinedAuth, extractToken };
