const crypto = require('crypto');
// Random human-looking transaction reference, e.g. VLN-7F3A9C21
function generateTxnId() {
  return 'VLN-' + crypto.randomBytes(4).toString('hex').toUpperCase();
}
module.exports = generateTxnId;
