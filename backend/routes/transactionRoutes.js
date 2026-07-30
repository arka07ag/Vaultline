const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const { getTransactions, transfer } = require('../controllers/transactionController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

router.get('/', protect, getTransactions);

router.post(
  '/transfer',
  protect,
  [
    body('contactKey').isString().notEmpty(),
    body('amount').isFloat({ gt: 0 }).withMessage('Amount must be greater than 0'),
  ],
  validate,
  transfer
);

module.exports = router;
