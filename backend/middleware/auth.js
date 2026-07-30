const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/env');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

// Protects a route: requires a valid Bearer JWT, attaches req.user and req.tokenId.
const protect = asyncHandler(async (req, res, next) => {
  let token = null;
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) token = authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized, no token provided' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Not authorized, invalid or expired token' });
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Not authorized, user no longer exists' });
  }

  req.user = user;
  req.tokenId = decoded.jti;
  next();
});

module.exports = { protect };
