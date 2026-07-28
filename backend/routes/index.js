// Master API router. Mounts auth, dashboard, reports, document upload and
// notification extras, then auto-generates full CRUD for every registered
// resource from the model registry.
const router = require('express').Router();
const { registry } = require('../models');
const { buildCrud } = require('../controllers/crudController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { upload } = require('../middleware/upload');
const { WRITE_ROLES } = require('../utils/roles');

const authRoutes = require('./auth');
const transportRoutes = require('./transport');
const dashboardCtrl = require('../controllers/dashboardController');
const reportCtrl = require('../controllers/reportController');
const docCtrl = require('../controllers/documentController');
const notifCtrl = require('../controllers/notificationController');
const { parseWorkbookRows } = require('../utils/excelImport');

// ---- Auth (public + protected inside) ----
router.use('/auth', authRoutes);

// ---- Transport (QR attendance & fleet) module ----
router.use('/transport', transportRoutes);

// ---- Dashboard & alerts ----
router.get('/dashboard', requireAuth, dashboardCtrl.dashboard);
router.get('/alerts', requireAuth, dashboardCtrl.alerts);
router.post('/alerts/sync', requireAuth, requireRole(...WRITE_ROLES), notifCtrl.sync);

// ---- Reports (JSON/CSV/XLSX/PDF) ----
router.get('/reports', requireAuth, reportCtrl.list);
router.get('/reports/:type', requireAuth, reportCtrl.getReport);

// ---- Document upload (must precede generic /documents routes) ----
router.post(
  '/documents/upload',
  requireAuth,
  requireRole(...WRITE_ROLES),
  upload.single('file'),
  docCtrl.uploadDocument
);

// ---- Notification extras (must precede generic /notifications/:id) ----
router.get('/notifications/unread-count', requireAuth, notifCtrl.unreadCount);
router.patch('/notifications/read-all', requireAuth, notifCtrl.markAllRead);
router.patch('/notifications/:id/read', requireAuth, notifCtrl.markRead);

// ---- Bulk Excel import ----
router.post('/import/:resource', requireAuth, requireRole(...WRITE_ROLES), upload.single('file'), async (req, res, next) => {
  try {
    const resourcePath = req.params.resource;
    const resource = registry.find((item) => item.path === resourcePath);
    if (!resource) return res.status(404).json({ error: 'Resource not found' });
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const rows = parseWorkbookRows(req.file.path);
    if (!rows.length) return res.status(400).json({ error: 'No rows found in the uploaded workbook' });

    const Model = resource.model;
    const requiredFields = Object.entries(Model.rawAttributes)
      .filter(([entryName, attr]) => {
        if (attr.autoIncrement || attr.autoIncrementIdentity) return false;
        if (attr.autoCreate || attr.autoUpdate) return false;
        if (attr.defaultValue !== undefined) return false;
        return attr.allowNull === false && entryName !== 'id' && entryName !== 'code';
      })
      .map(([name, attr]) => ({ name, field: attr.field || name }));

    const errors = [];
    const created = [];
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const missing = requiredFields.filter((f) => {
        const val = row[f.name] ?? row[f.field];
        return val === undefined || val === null || val === '';
      });
      if (missing.length) {
        errors.push({ row: i + 1, error: `Missing required field(s): ${missing.map((f) => f.name).join(', ')}`, data: row });
        continue;
      }
      const payload = { ...row };
      delete payload.id;
      if (!payload.code) payload.code = await require('../utils/codes').nextCode(Model);
      const doc = await Model.create(payload);
      created.push(doc.toJSON());
    }

    if (errors.length && !created.length) {
      return res.status(400).json({ error: 'All rows failed validation', details: errors });
    }
    return res.status(200).json({ data: created, meta: { total: created.length, errors: errors.length ? errors : undefined } });
  } catch (err) {
    next(err);
  }
});

// ---- Generic CRUD for every resource ----
for (const resource of registry) {
  const crud = buildCrud(resource);
  const base = `/${resource.path}`;
  const readGuard = resource.readRoles
    ? [requireAuth, requireRole(...resource.readRoles)]
    : [requireAuth];
  router.get(base, ...readGuard, crud.list);
  router.get(`${base}/:id`, ...readGuard, crud.getOne);
  if (!resource.readOnly) {
    router.post(base, requireAuth, requireRole(...resource.writeRoles), crud.create);
    router.put(`${base}/:id`, requireAuth, requireRole(...resource.writeRoles), crud.update);
    router.patch(`${base}/:id`, requireAuth, requireRole(...resource.writeRoles), crud.update);
    router.delete(`${base}/:id`, requireAuth, requireRole(...resource.writeRoles), crud.remove);
  }
}

module.exports = router;
