const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { hashPassword } = require('../models/User');

test('hashPassword creates a salted bcrypt hash for a plain password', async () => {
  const password = 'StrongP@ssw0rd!';
  const hashed = await hashPassword(password, 10);

  assert.match(hashed, /^\$2[aby]\$/);
  const isMatch = await bcrypt.compare(password, hashed);
  assert.equal(isMatch, true);
});
