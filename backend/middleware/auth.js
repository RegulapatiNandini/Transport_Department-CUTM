// Authentication middleware. Accepts a JWT via the Authorization: Bearer header
// or an httpOnly `erp_token` cookie. Attaches the decoded user to req.user.
const { verifyToken } = require('../utils/token');

function extractToken(req) {
  const header = req.headers.authorization || '';
  const m = header.match(/^Bearer\s+(.+)$/i);
  if (m) return m[1];
  if (req.cookies && req.cookies.erp_token) return req.cookies.erp_token;
  return null;
}

function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    req.user = verifyToken(token);
    return next();
  } catch (_) {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

// Attaches req.user when a valid token is present, but never blocks the request.
function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (token) {
    try {
      req.user = verifyToken(token);
    } catch (_) {
      /* ignore */
    }
  }
  return next();
}

module.exports = { requireAuth, optionalAuth, extractToken };
