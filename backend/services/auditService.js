// Fire-and-forget audit logging for write operations. Never throws into the
// request path.
const AuditLog = require('../models/AuditLog');
const { nextCode } = require('../utils/codes');

async function audit(req, action, entity, entityId, details = '') {
  try {
    const u = (req && req.user) || {};
    await AuditLog.create({
      code: await nextCode(AuditLog),
      actorEmail: u.email || u.username || 'system',
      actorRole: u.role || '',
      action,
      entity,
      entityId: String(entityId || ''),
      details,
      ip: (req && (req.ip || req.headers['x-forwarded-for'])) || '',
      at: new Date(),
    });
  } catch (_) {
    /* auditing must never break the request */
  }
}

module.exports = { audit };
