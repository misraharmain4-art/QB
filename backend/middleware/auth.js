/**
 * QuickBasket – Authentication & Role-based access control middleware
 */

const { verifyAccessToken } = require('../utils/jwtHelper');
const { unauthorized, forbidden } = require('../utils/apiResponse');

/**
 * authenticate – Validates the Bearer token and attaches req.user.
 */
const authenticate = (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return unauthorized(res, 'No token provided');
  }
  const token = header.split(' ')[1];
  try {
    const payload = verifyAccessToken(token);
    req.user = payload; // { user_id, role, email }
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return unauthorized(res, 'Token expired');
    }
    return unauthorized(res, 'Invalid token');
  }
};

/**
 * authorize – Restricts route to specific roles.
 * Usage: authorize('admin'), authorize('shopkeeper', 'admin')
 */
const authorize = (...roles) => {
  const allowed = roles.flat();
  return (req, res, next) => {
    if (!req.user) return unauthorized(res);
    if (!allowed.includes(req.user.role)) {
      return forbidden(res, `Access restricted to: ${allowed.join(', ')}`);
    }
    next();
  };
};

module.exports = { authenticate, authorize };
