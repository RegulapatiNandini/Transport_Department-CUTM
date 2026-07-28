// Short-lived JWTs for registered scanner devices (SDD §6.2). Signed with a
// dedicated secret and tagged kind:"device" so they can never be confused with
// user session tokens.
const jwt = require('jsonwebtoken');
const config = require('../config/env');

function signDeviceToken(device) {
  return jwt.sign(
    {
      kind: 'device',
      sub: device.code,
      name: device.deviceName || '',
      route: device.assignedRouteCode || '',
    },
    config.deviceJwtSecret,
    { expiresIn: config.deviceJwtExpiresIn }
  );
}

function verifyDeviceToken(token) {
  const decoded = jwt.verify(token, config.deviceJwtSecret);
  if (!decoded || decoded.kind !== 'device') {
    throw new Error('Not a device token');
  }
  return decoded;
}

module.exports = { signDeviceToken, verifyDeviceToken };
