// QR signing & lifecycle service for the transport attendance module.
const crypto = require('crypto');
const QRCode = require('qrcode');
const config = require('../config/env');
const QrCode = require('../models/QrCode');
const { nextCode } = require('../utils/codes');

// --- signing ---------------------------------------------------------------
function signWith(secret, payloadVersion, employeeId) {
  const message = `${payloadVersion}|${employeeId}`;
  return crypto.createHmac('sha256', secret).update(message).digest('hex').slice(0, 32);
}

function computeSignature(payloadVersion, employeeId) {
  return signWith(config.qrSecret, payloadVersion, employeeId);
}

function verifySignature(payloadVersion, employeeId, presentedSig) {
  if (!presentedSig) return false;
  const candidates = [config.qrSecret];
  if (config.qrSecretPrevious) candidates.push(config.qrSecretPrevious);
  const presented = Buffer.from(String(presentedSig));
  for (const secret of candidates) {
    const expected = Buffer.from(signWith(secret, payloadVersion, employeeId));
    if (expected.length === presented.length && crypto.timingSafeEqual(expected, presented)) {
      return true;
    }
  }
  return false;
}

// --- payload ---------------------------------------------------------------
function buildPayloadObject(employee, signature, payloadVersion = 1) {
  return {
    v: payloadVersion,
    eid: employee.employeeId,
    name: employee.name,
    dept: employee.department || '',
    sig: signature,
  };
}

function encodePayload(payloadObject) {
  return JSON.stringify(payloadObject);
}

// --- lifecycle -------------------------------------------------------------
async function generateForEmployee(employee, actorCode = '') {
  const payloadVersion = 1;
  const signature = computeSignature(payloadVersion, employee.employeeId);
  const payloadObject = buildPayloadObject(employee, signature, payloadVersion);

  await QrCode.update(
    { status: 'superseded' },
    { where: { employeeId: employee.employeeId, status: 'active' } }
  );

  const doc = await QrCode.create({
    code: await nextCode(QrCode),
    employeeId: employee.employeeId,
    employeeName: employee.name,
    department: employee.department || '',
    payloadVersion,
    signature,
    payload: encodePayload(payloadObject),
    status: 'active',
    generatedAt: new Date(),
    generatedBy: actorCode,
    printStatus: 'pending',
  });
  return doc;
}

async function revokeForEmployee(employeeId, actorCode = '', reason = '') {
  const active = await QrCode.findOne({ where: { employeeId, status: 'active' } });
  if (!active) return null;
  active.status = 'revoked';
  active.revokedAt = new Date();
  active.revokedBy = actorCode;
  active.revocationReason = reason;
  await active.save();
  return active;
}

// --- image rendering -------------------------------------------------------
async function toPngBuffer(qrContent, { width = 1024 } = {}) {
  return QRCode.toBuffer(qrContent, {
    errorCorrectionLevel: 'M',
    type: 'png',
    width,
    margin: 2,
  });
}

async function toDataUrl(qrContent, { width = 320 } = {}) {
  return QRCode.toDataURL(qrContent, {
    errorCorrectionLevel: 'M',
    width,
    margin: 2,
  });
}

module.exports = {
  computeSignature,
  verifySignature,
  buildPayloadObject,
  encodePayload,
  generateForEmployee,
  revokeForEmployee,
  toPngBuffer,
  toDataUrl,
};
