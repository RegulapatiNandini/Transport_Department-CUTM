// Small hashing helpers. Device API keys are stored only as SHA-256 hashes
// (SDD §6.2) — the plaintext key is shown once at registration and never kept.
const crypto = require('crypto');

function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

// URL-safe random key, e.g. "k7Qy...". 32 bytes -> 43 base64url chars.
function randomKey(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}

module.exports = { sha256Hex, randomKey };
