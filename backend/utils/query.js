// Build a paginated/filtered/sorted Sequelize query from request query params.
// Shared by the generic CRUD controller so every list endpoint behaves the same.
const { Op } = require('sequelize');

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function listQuery(Model, params = {}, opts = {}) {
  const { search = '', page = '1', limit = '0', sort = '', order = 'asc', ...rest } = params;
  const searchFields = opts.searchFields || [];
  const filterFields = opts.filterFields || [];

  const where = {};

  // Exact-match filters (only for whitelisted fields).
  for (const key of filterFields) {
    if (rest[key] !== undefined && rest[key] !== '') {
      where[key] = rest[key];
    }
  }

  // Free-text search across whitelisted fields (case-insensitive LIKE OR).
  if (search && searchFields.length) {
    const searchConditions = searchFields.map((f) => ({
      [f]: { [Op.like]: `%${search}%` }
    }));
    where[Op.or] = searchConditions;
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.max(0, parseInt(limit, 10) || 0);

  const orderSpec = sort
    ? [[sort, order.toUpperCase() === 'DESC' ? 'DESC' : 'ASC']]
    : [['createdAt', 'DESC']];

  const queryOpts = {
    where,
    order: orderSpec,
  };

  if (limitNum > 0) {
    queryOpts.limit = limitNum;
    queryOpts.offset = (pageNum - 1) * limitNum;
  }

  const { rows, count: total } = await Model.findAndCountAll(queryOpts);

  return {
    items: rows.map((r) => (typeof r.toJSON === 'function' ? r.toJSON() : r)),
    total,
    page: pageNum,
    limit: limitNum,
    pages: limitNum > 0 ? Math.ceil(total / limitNum) : 1,
  };
}

// Resolve a single document by our public `id` (code) OR raw numeric ID.
async function findByPublicId(Model, id) {
  if (!id) return null;
  let doc = await Model.findOne({ where: { code: String(id) } });
  if (!doc && !isNaN(id)) {
    doc = await Model.findByPk(Number(id));
  }
  return doc;
}

module.exports = { listQuery, findByPublicId, escapeRegex };
