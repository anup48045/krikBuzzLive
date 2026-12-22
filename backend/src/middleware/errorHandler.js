const { AppError, sendError } = require('../utils/apiResponse');

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof AppError) {
    return sendError(res, err.status, err.code, err.message);
  }

  // Mongoose duplicate key
  if (err && err.code === 11000) {
    return sendError(res, 409, 'CONFLICT', 'Resource already exists.');
  }

  // Mongoose validation error
  if (err && err.name === 'ValidationError') {
    return sendError(res, 400, 'VALIDATION_ERROR', err.message);
  }

  // Malformed JSON body
  if (err && err.type === 'entity.parse.failed') {
    return sendError(res, 400, 'INVALID_JSON', 'Malformed JSON request body.');
  }

  console.error('[UnhandledError]', err?.message || err);
  return sendError(res, 500, 'INTERNAL_ERROR', 'An unexpected server error occurred.');
}

module.exports = errorHandler;
