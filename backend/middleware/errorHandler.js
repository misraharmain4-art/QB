/**
 * QuickBasket – Global Express error handler
 * Must be registered AFTER all routes.
 */

const logger = require('../utils/logger');

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  logger.error(`${req.method} ${req.url} → ${err.message}`, { stack: err.stack });

  // Joi / express-validator validation errors (passed via next(err))
  if (err.isJoi || err.type === 'validation') {
    return res.status(400).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: err.message, details: err.details || null },
    });
  }

  // MySQL duplicate entry
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      error: { code: 'DUPLICATE_ENTRY', message: 'A record with this value already exists.' },
    });
  }

  // MySQL foreign-key constraint
  if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_NO_REFERENCED_ROW_2') {
    return res.status(400).json({
      success: false,
      error: { code: 'CONSTRAINT_ERROR', message: 'Related record does not exist or cannot be deleted.' },
    });
  }

  const statusCode = err.statusCode || 500;
  const message    = process.env.NODE_ENV === 'production' && statusCode === 500
    ? 'An unexpected error occurred'
    : err.message;

  return res.status(statusCode).json({
    success: false,
    error: { code: err.code || 'INTERNAL_ERROR', message },
  });
};

module.exports = errorHandler;
