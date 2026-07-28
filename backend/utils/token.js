// JWT sign/verify helpers.
const jwt = require('jsonwebtoken');
const config = require('../config/env');

function signToken(user) {
  return jwt.sign(
    {
      sub: user.code || String(user._id || user.id),
      name: user.name,
      email: user.email || '',
      username: user.username || '',
      role: user.role,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

function verifyToken(token) {
  return jwt.verify(token, config.jwtSecret);
}

module.exports = { signToken, verifyToken };
