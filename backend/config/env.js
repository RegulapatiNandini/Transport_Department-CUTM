// Centralised environment/config loader. Reads .env once and exposes a typed
// config object used across the whole backend.
const path = require('path');
const dotenv = require('dotenv');

// Load .env from the project root regardless of where node was launched.
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

const ROOT = path.resolve(__dirname, '..', '..');

const config = {
  env: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  host: process.env.HOST || '127.0.0.1',
  port: parseInt(process.env.PORT || '4000', 10),

  mysqlHost: process.env.MYSQL_HOST || '127.0.0.1',
  mysqlPort: parseInt(process.env.MYSQL_PORT || '3306', 10),
  mysqlUser: process.env.MYSQL_USER || 'root',
  mysqlPassword: process.env.MYSQL_PASSWORD || '',
  mysqlDatabase: process.env.MYSQL_DATABASE || 'erp_transport',

  jwtSecret: process.env.JWT_SECRET || 'erp-transport-dev-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',
  cookieSecret: process.env.COOKIE_SECRET || 'erp-transport-cookie-secret',

  // --- QR attendance & fleet module (100% local) ---
  // Secret used to HMAC-SHA256 sign QR payloads ("v|employeeId"). Keep private.
  qrSecret: process.env.QR_SECRET || 'erp-transport-qr-dev-secret-change-me',
  // Previous QR secret accepted during a rotation window (optional).
  qrSecretPrevious: process.env.QR_SECRET_PREVIOUS || '',
  // Secret used to sign short-lived scanner-device JWTs.
  deviceJwtSecret: process.env.DEVICE_JWT_SECRET || 'erp-transport-device-dev-secret',
  deviceJwtExpiresIn: process.env.DEVICE_JWT_EXPIRES_IN || '8h',
  // Default geofence radius (metres) when a stop does not define its own.
  geofenceRadiusM: parseInt(process.env.GEOFENCE_RADIUS_M || '500', 10),
  // Minutes within which an identical employee+route+type scan is a duplicate.
  scanDedupWindowMin: parseInt(process.env.SCAN_DEDUP_WINDOW_MIN || '5', 10),
  // OpenStreetMap raster tile URL for the live map (no API key required).
  mapTileUrl: process.env.MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',

  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleAllowedOrigins: (process.env.GOOGLE_ALLOWED_ORIGINS || 'http://127.0.0.1:4000,http://localhost:4000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  apiBaseUrl: process.env.API_BASE_URL || '',

  paths: {
    root: ROOT,
    frontend: path.join(ROOT, 'frontend'),
    uploads: path.join(ROOT, process.env.UPLOAD_DIR || 'uploads'),
  },
  maxUploadBytes: parseInt(process.env.MAX_UPLOAD_MB || '15', 10) * 1024 * 1024,
};

module.exports = config;
