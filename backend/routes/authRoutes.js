const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const ctrl = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimiter');

router.post(
  '/signup',
  authLimiter,
  [
    body('email').isEmail().withMessage('Valid email required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validate,
  ctrl.signup
);

router.post(
  '/login',
  authLimiter,
  [body('email').isEmail(), body('password').notEmpty()],
  validate,
  ctrl.login
);

router.post(
  '/demo-login',
  authLimiter,
  [body('deviceId').isString().isLength({ min: 8, max: 128 })],
  validate,
  ctrl.demoLogin
);

router.get('/me', protect, ctrl.me);
router.post('/logout', protect, ctrl.logout);

router.post(
  '/enroll-voice',
  protect,
  [body('fingerprint').isArray({ min: 4, max: 32 })],
  validate,
  ctrl.enrollVoice
);

router.post(
  '/verify-voice',
  protect,
  authLimiter,
  [body('fingerprint').isArray({ min: 4, max: 32 })],
  validate,
  ctrl.verifyVoice
);

router.post(
  '/set-pin',
  protect,
  [body('pin').matches(/^\d{4}$/).withMessage('PIN must be exactly 4 digits')],
  validate,
  ctrl.setPin
);

router.post(
  '/verify-pin',
  protect,
  authLimiter,
  [body('pin').matches(/^\d{4}$/)],
  validate,
  ctrl.verifyPin
);

router.post('/reset-demo', protect, ctrl.resetDemo);

module.exports = router;
