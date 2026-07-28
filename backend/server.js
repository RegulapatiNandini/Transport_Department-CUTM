// ERP Transport Management System — single Express server.
// Serves the REST API under /api, uploaded files under /uploads, the frontend
// SPA for everything else, and realtime updates over Socket.io.
const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { Server } = require('socket.io');

const config = require('./config/env');
const { connectDB, sequelize } = require('./config/db');
const logger = require('./utils/logger');
const apiRoutes = require('./routes');
const { notFound, errorHandler } = require('./utils/response');

// Import all models so Sequelize registers them before sync.
require('./models');

async function start() {
  await connectDB();

  // Sync all Sequelize models to MySQL (creates tables if they don't exist).
  await sequelize.sync({ alter: false });
  logger.info('MySQL tables synced (alter: false).');

  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '12mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser(config.cookieSecret));

  // Uploaded documents/photos.
  app.use('/uploads', express.static(config.paths.uploads));

  // Frontend static assets.
  app.use(express.static(config.paths.frontend));

  // Health check.
  app.get('/api/health', (req, res) =>
    res.json({ status: 'ok', service: 'erp-transport', env: config.env, ts: Date.now() })
  );

  // REST API.
  app.use('/api', apiRoutes);
  app.use('/api', notFound); // unmatched /api → JSON 404

  // SPA fallback: any non-API, non-upload path serves the app shell.
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) return next();
    return res.sendFile(path.join(config.paths.frontend, 'index.html'));
  });

  app.use(errorHandler);

  const server = http.createServer(app);

  // Realtime layer.
  const io = new Server(server, { cors: { origin: true, credentials: true } });
  app.set('io', io);
  io.on('connection', (socket) => {
    logger.info(`socket connected: ${socket.id}`);
    socket.on('disconnect', () => {});
  });

  server.listen(config.port, config.host, () => {
    logger.ok(`ERP Transport running at http://${config.host}:${config.port}`);
    logger.info('Login page:  http://' + config.host + ':' + config.port + '/');
    logger.info('API base:    http://' + config.host + ':' + config.port + '/api');
  });

  return server;
}

start().catch((err) => {
  logger.error(`Failed to start server: ${err.message}`);
  process.exit(1);
});
