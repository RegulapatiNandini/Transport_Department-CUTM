// Consistent API response envelope + async wrapper + 404/error handlers.
//   success list : { data: [...], meta: { total, page, limit, pages } }
//   success one  : { data: {...} }
//   failure      : { error: "message", details?: [...] }
const logger = require('./logger');

function ok(res, data, meta) {
  const body = { data };
  if (meta) body.meta = meta;
  return res.json(body);
}

function created(res, data) {
  return res.status(201).json({ data });
}

function fail(res, status, error, details) {
  const body = { error };
  if (details) body.details = details;
  return res.status(status).json(body);
}

// Wrap async route handlers so rejected promises reach the error middleware.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function notFound(req, res) {
  return res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || err.statusCode || 500;

  // Mongoose validation / cast / duplicate-key -> 400/409 with helpful message.
  if (err.name === 'ValidationError') {
    const details = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: 'Validation failed', details });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ error: `Invalid value for "${err.path}"` });
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || { field: '' })[0];
    return res.status(409).json({ error: `Duplicate value for "${field}"` });
  }

  if (status >= 500) logger.error(`${req.method} ${req.originalUrl} -> ${err.stack || err.message}`);
  return res.status(status).json({ error: err.message || 'Internal server error' });
}

// Helper to throw an HTTP error from anywhere.
function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

module.exports = { ok, created, fail, asyncHandler, notFound, errorHandler, httpError };
