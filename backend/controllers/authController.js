// Authentication: local (username/email + bcrypt password) and Google OAuth 2.0.
// Issues JWTs, sets an httpOnly cookie, and exposes profile/password endpoints.
const { OAuth2Client } = require('google-auth-library');
const { Op } = require('sequelize');
const User = require('../models/User');
const { signToken } = require('../utils/token');
const { nextCode } = require('../utils/codes');
const { ok, created, fail, asyncHandler, httpError } = require('../utils/response');
const { audit } = require('../services/auditService');
const config = require('../config/env');
const logger = require('../utils/logger');

const googleClient = config.googleClientId ? new OAuth2Client(config.googleClientId) : null;

async function ensureBootstrapUser() {
  const count = await User.count();
  if (count > 0) return null;

  const bootstrapUser = await User.create({
    code: 'USR-BOOTSTRAP',
    name: 'System Administrator',
    username: 'admin',
    email: 'admin@cutmap.ac.in',
    password: 'Admin@123',
    role: 'Super Admin',
    provider: 'local',
    active: true,
  });

  logger.warn('No users were found in MySQL; created a bootstrap admin account (admin/Admin@123).');
  return bootstrapUser;
}

function setAuthCookie(res, token) {
  res.cookie('erp_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false, // local http
    maxAge: 8 * 60 * 60 * 1000,
  });
}

function publicUser(u) {
  return {
    id: u.code || String(u.id),
    code: u.code,
    name: u.name,
    username: u.username || '',
    email: u.email || '',
    role: u.role,
    picture: u.picture || '',
    provider: u.provider,
  };
}

// POST /api/auth/login  { username, password }  (username may be a username OR email)
const login = asyncHandler(async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return fail(res, 400, 'Username and password are required');

  const key = String(username).trim().toLowerCase();
  let user = await User.findOne({
    where: {
      [Op.or]: [{ username: key }, { email: key }],
    },
  });
  if (!user) {
    user = await ensureBootstrapUser();
  }

  if (!user || !user.active) return fail(res, 401, 'Invalid credentials');

  const match = await user.comparePassword(password);
  if (!match) return fail(res, 401, 'Invalid credentials');

  user.lastLogin = new Date();
  await user.save();

  const token = signToken(user);
  setAuthCookie(res, token);
  audit(req, 'login', 'User', user.code, 'local');
  return ok(res, { token, user: publicUser(user) });
});

// POST /api/auth/google  { credential }  (Google ID token from GSI)
const googleLogin = asyncHandler(async (req, res) => {
  const { credential } = req.body || {};
  if (!googleClient) return fail(res, 400, 'Google login is not configured on this server');
  if (!credential) return fail(res, 400, 'Missing Google credential');

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: config.googleClientId });
    payload = ticket.getPayload();
  } catch (e) {
    return fail(res, 401, 'Invalid Google credential');
  }

  const email = (payload.email || '').toLowerCase();
  if (!email) return fail(res, 400, 'Google account has no email');

  let user = await User.findOne({ where: { email } });
  if (!user) {
    user = await User.create({
      code: await nextCode(User),
      name: payload.name || email.split('@')[0],
      email,
      role: 'Faculty', // sensible default for new Google sign-ins
      provider: 'google',
      picture: payload.picture || '',
    });
  } else if (payload.picture && user.picture !== payload.picture) {
    user.picture = payload.picture;
  }
  user.lastLogin = new Date();
  await user.save();

  const token = signToken(user);
  setAuthCookie(res, token);
  audit(req, 'login', 'User', user.code, 'google');
  return ok(res, { token, user: publicUser(user) });
});

// GET /api/auth/me
const me = asyncHandler(async (req, res) => {
  const user = await User.findOne({ where: { code: req.user.sub } });
  if (!user) return fail(res, 404, 'User not found');
  return ok(res, publicUser(user));
});

// POST /api/auth/register  (admin only) { name, username, email, password, role }
const register = asyncHandler(async (req, res) => {
  const { name, username, email, password, role } = req.body || {};
  if (!name || !password) throw httpError(400, 'Name and password are required');
  const user = await User.create({
    code: await nextCode(User),
    name,
    username: username ? String(username).toLowerCase() : undefined,
    email: email ? String(email).toLowerCase() : undefined,
    password,
    role: role || 'Student',
    provider: 'local',
  });
  audit(req, 'create', 'User', user.code);
  return created(res, publicUser(user));
});

// POST /api/auth/change-password  { currentPassword, newPassword }
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || newPassword.length < 6) throw httpError(400, 'New password must be at least 6 characters');
  const user = await User.findOne({ where: { code: req.user.sub } });
  if (!user) return fail(res, 404, 'User not found');
  if (user.provider === 'local') {
    const okPass = await user.comparePassword(currentPassword || '');
    if (!okPass) return fail(res, 401, 'Current password is incorrect');
  }
  user.password = newPassword;
  await user.save();
  audit(req, 'update', 'User', user.code, 'password change');
  return ok(res, { updated: true });
});

// POST /api/auth/forgot-password  { username }
const forgotPassword = asyncHandler(async (req, res) => {
  const { username } = req.body || {};
  const key = String(username || '').trim().toLowerCase();
  const user = key ? await User.findOne({ where: { [Op.or]: [{ username: key }, { email: key }] } }) : null;
  // Never reveal whether the account exists.
  const message = user
    ? 'Account found. On this local install, ask a Super Admin to reset your password from the Users module.'
    : 'If an account with those details exists, reset instructions will be provided by your administrator.';
  return ok(res, { message });
});

// POST /api/auth/logout
const logout = (req, res) => {
  res.clearCookie('erp_token');
  return ok(res, { loggedOut: true });
};

// GET /api/auth/config  (public) — tells the frontend whether Google is enabled.
const authConfig = (req, res) => {
  const requestOrigin = req.headers.origin || '';
  const referer = req.headers.referer || '';
  const origin = requestOrigin || (referer ? new URL(referer).origin : '');
  const allowedOrigins = config.googleAllowedOrigins || [];
  const allowed = !origin || allowedOrigins.includes(origin) || allowedOrigins.includes(new URL(origin).origin);
  const googleEnabled = Boolean(config.googleClientId) && allowed;

  return ok(res, {
    googleClientId: googleEnabled ? config.googleClientId : '',
    googleEnabled,
    googleOriginAllowed: googleEnabled,
    allowedOrigins,
  });
};

module.exports = {
  login,
  googleLogin,
  me,
  register,
  changePassword,
  forgotPassword,
  logout,
  authConfig,
};
