const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { JWT_SECRET, JWT_EXPIRES_IN } = require('../config/env');

function generateToken(userId) {
  const jti = crypto.randomUUID();
  const token = jwt.sign({ sub: userId.toString(), jti }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
  const decoded = jwt.decode(token);
  return { token, jti, expiresAt: new Date(decoded.exp * 1000) };
}

module.exports = generateToken;
