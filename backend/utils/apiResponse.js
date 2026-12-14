/**
 * QuickBasket – Standardised API response helpers
 */

const success = (res, data = {}, message = 'Success', statusCode = 200, pagination = null) => {
  const body = { success: true, message, data };
  if (pagination) body.pagination = pagination;
  return res.status(statusCode).json(body);
};

const created = (res, data = {}, message = 'Created') =>
  success(res, data, message, 201);

const error = (res, message = 'An error occurred', statusCode = 500, code = 'INTERNAL_ERROR', details = null) => {
  const body = { success: false, error: { code, message } };
  if (details) body.error.details = details;
  return res.status(statusCode).json(body);
};

const validationError = (res, details) =>
  error(res, 'Validation failed', 400, 'VALIDATION_ERROR', details);

const notFound = (res, message = 'Resource not found') =>
  error(res, message, 404, 'NOT_FOUND');

const unauthorized = (res, message = 'Authentication required') =>
  error(res, message, 401, 'UNAUTHORIZED');

const forbidden = (res, message = 'Access denied') =>
  error(res, message, 403, 'FORBIDDEN');

const conflict = (res, message = 'Conflict', details = null) =>
  error(res, message, 409, 'CONFLICT', details);

// Aliases used across controllers and route handlers
const successResponse = success;
const errorResponse   = error;

module.exports = {
  success,
  created,
  error,
  validationError,
  notFound,
  unauthorized,
  forbidden,
  conflict,
  successResponse,
  errorResponse,
};
