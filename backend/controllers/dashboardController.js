// Dashboard + alerts endpoints.
const { asyncHandler, ok } = require('../utils/response');
const { getDashboard } = require('../services/analyticsService');
const { computeAlerts } = require('../services/alertService');

const dashboard = asyncHandler(async (req, res) => {
  const data = await getDashboard();
  return ok(res, data);
});

const alerts = asyncHandler(async (req, res) => {
  const days = parseInt(req.query.days || '60', 10);
  const list = await computeAlerts(days);
  return ok(res, list, { total: list.length });
});

module.exports = { dashboard, alerts };
