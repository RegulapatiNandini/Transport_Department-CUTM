// Generic CRUD controller factory. Given a registry resource it returns the
// five REST handlers. Codes are auto-assigned on create; writes are audited
// and broadcast over Socket.io (if attached to the app).
const { listQuery, findByPublicId } = require('../utils/query');
const { nextCode } = require('../utils/codes');
const { ok, created, fail, asyncHandler } = require('../utils/response');
const { audit } = require('../services/auditService');

function emit(req, event, payload) {
  const io = req.app && req.app.get('io');
  if (io) io.emit(event, payload);
}

function buildCrud(resource) {
  const Model = resource.model;
  const opts = { searchFields: resource.searchFields || [], filterFields: resource.filterFields || [] };
  const name = Model.name || Model.modelName;

  return {
    list: asyncHandler(async (req, res) => {
      const result = await listQuery(Model, req.query, opts);
      return ok(res, result.items, {
        total: result.total,
        page: result.page,
        limit: result.limit,
        pages: result.pages,
      });
    }),

    getOne: asyncHandler(async (req, res) => {
      const doc = await findByPublicId(Model, req.params.id);
      if (!doc) return fail(res, 404, `${name} not found`);
      return ok(res, typeof doc.toJSON === 'function' ? doc.toJSON() : doc);
    }),

    create: asyncHandler(async (req, res) => {
      const body = { ...req.body };
      delete body.id;
      delete body._id;
      if (!body.code) body.code = await nextCode(Model);
      const doc = await Model.create(body);
      const json = typeof doc.toJSON === 'function' ? doc.toJSON() : doc;
      audit(req, 'create', name, json.code);
      emit(req, `${resource.path}:created`, json);
      return created(res, json);
    }),

    update: asyncHandler(async (req, res) => {
      const doc = await findByPublicId(Model, req.params.id);
      if (!doc) return fail(res, 404, `${name} not found`);
      const body = { ...req.body };
      delete body.id;
      delete body._id;
      delete body.code; // code is immutable
      await doc.update(body);
      const json = typeof doc.toJSON === 'function' ? doc.toJSON() : doc;
      audit(req, 'update', name, json.code);
      emit(req, `${resource.path}:updated`, json);
      return ok(res, json);
    }),

    remove: asyncHandler(async (req, res) => {
      const doc = await findByPublicId(Model, req.params.id);
      if (!doc) return fail(res, 404, `${name} not found`);
      const code = doc.code;
      await doc.destroy();
      audit(req, 'delete', name, code);
      emit(req, `${resource.path}:deleted`, { id: req.params.id, code });
      return ok(res, { id: req.params.id, deleted: true });
    }),
  };
}

module.exports = { buildCrud };
