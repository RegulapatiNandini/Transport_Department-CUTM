// Report endpoints: list types + fetch a report as JSON/CSV/Excel/PDF.
const { asyncHandler, ok, fail } = require('../utils/response');
const reportService = require('../services/reportService');

const list = (req, res) => ok(res, reportService.listReports());

function stamp() {
  return new Date().toISOString().slice(0, 10);
}

const getReport = asyncHandler(async (req, res) => {
  const type = req.params.type;
  const format = String(req.query.format || 'json').toLowerCase();
  const report = await reportService.buildReport(type, req.query);
  if (!report) return fail(res, 404, `Unknown report type: ${type}`);

  const fname = `${type}-report-${stamp()}`;

  if (format === 'csv') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fname}.csv"`);
    return res.send(reportService.toCSV(report));
  }
  if (format === 'xlsx' || format === 'excel') {
    const buf = reportService.toXLSX(report);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fname}.xlsx"`);
    return res.send(buf);
  }
  if (format === 'pdf') {
    const buf = await reportService.toPDF(report);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fname}.pdf"`);
    return res.send(buf);
  }
  return ok(res, report);
});

module.exports = { list, getReport };
