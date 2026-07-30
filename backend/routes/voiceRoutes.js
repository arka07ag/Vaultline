const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const { parseCommand, getCommandHistory } = require('../controllers/voiceController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.post(
  '/command',
  protect,
  [body('transcript').isString().isLength({ min: 1, max: 500 })],
  validate,
  parseCommand
);

router.get('/history', protect, getCommandHistory);

module.exports = router;
