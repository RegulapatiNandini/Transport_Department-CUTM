// Notification extras: unread count, mark read / mark all read, and (admin)
// regenerate expiry notifications.
const Notification = require('../models/Notification');
const { ok, fail, asyncHandler } = require('../utils/response');
const { findByPublicId } = require('../utils/query');
const { syncNotifications } = require('../services/alertService');

const unreadCount = asyncHandler(async (req, res) => {
  const count = await Notification.count({ where: { read: false } });
  return ok(res, { count });
});

const markRead = asyncHandler(async (req, res) => {
  const doc = await findByPublicId(Notification, req.params.id);
  if (!doc) return fail(res, 404, 'Notification not found');
  doc.read = true;
  await doc.save();
  return ok(res, typeof doc.toJSON === 'function' ? doc.toJSON() : doc);
});

const markAllRead = asyncHandler(async (req, res) => {
  await Notification.update({ read: true }, { where: { read: false } });
  return ok(res, { updated: true });
});

const sync = asyncHandler(async (req, res) => {
  const count = await syncNotifications();
  const io = req.app.get('io');
  if (io) io.emit('notifications:synced', { count });
  return ok(res, { synced: count });
});

module.exports = { unreadCount, markRead, markAllRead, sync };
