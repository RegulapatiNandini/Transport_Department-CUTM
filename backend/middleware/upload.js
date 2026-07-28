// Multer file-upload middleware. Stores files on disk under uploads/ and only
// accepts PDF and common image formats.
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const config = require('../config/env');

const DEST = path.join(config.paths.uploads, 'documents');
fs.mkdirSync(DEST, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, DEST),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const base = path
      .basename(file.originalname, ext)
      .replace(/[^a-z0-9]+/gi, '-')
      .slice(0, 40)
      .replace(/^-+|-+$/g, '');
    const stamp = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    cb(null, `${base || 'file'}-${stamp}${ext}`);
  },
});

const ALLOWED = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
  'application/csv',
  'application/octet-stream',
]);
const ALLOWED_EXT = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.xlsx', '.xls', '.csv']);

function fileFilter(req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (ALLOWED.has(file.mimetype) || ALLOWED_EXT.has(ext)) return cb(null, true);
  return cb(new Error('Only PDF, image, Excel, and CSV files are allowed'));
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: config.maxUploadBytes },
});

module.exports = { upload };
