// Document upload handler. Accepts a multipart file + optional metadata and
// creates a Document record pointing at the stored file.
const Document = require('../models/Document');
const { nextCode } = require('../utils/codes');
const { created, fail, asyncHandler } = require('../utils/response');
const { audit } = require('../services/auditService');

const uploadDocument = asyncHandler(async (req, res) => {
  if (!req.file) return fail(res, 400, 'No file uploaded (field name must be "file")');
  const b = req.body || {};
  const doc = await Document.create({
    code: await nextCode(Document),
    title: b.title || req.file.originalname,
    category: b.category || 'General',
    vehicleCode: b.vehicleCode || '',
    vehicleNumber: b.vehicleNumber || '',
    entityType: b.entityType || 'vehicle',
    documentUrl: `/uploads/documents/${req.file.filename}`,
    fileName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
    uploadedBy: (req.user && (req.user.email || req.user.username)) || 'system',
    notes: b.notes || '',
    expiryDate: b.expiryDate || '',
  });
  audit(req, 'upload', 'Document', doc.code, req.file.originalname);
  const io = req.app.get('io');
  if (io) io.emit('documents:created', doc.toJSON());
  return created(res, doc);
});

module.exports = { uploadDocument };
