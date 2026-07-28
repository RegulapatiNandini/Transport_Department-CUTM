// Authentication routes (mostly public; /me, /change-password, /register require a session).
const router = require('express').Router();
const c = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');
const { ADMIN_ROLES } = require('../utils/roles');

router.get('/config', c.authConfig);
router.post('/login', c.login);
router.post('/google', c.googleLogin);
router.post('/forgot-password', c.forgotPassword);
router.post('/logout', c.logout);

router.get('/me', requireAuth, c.me);
router.post('/change-password', requireAuth, c.changePassword);
router.post('/register', requireAuth, requireRole(...ADMIN_ROLES), c.register);

module.exports = router;
