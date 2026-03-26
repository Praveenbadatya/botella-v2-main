/**
 * Business error classes for consistent error handling
 */

class BusinessError extends Error {
  constructor(message, code = 'BUSINESS_ERROR', details = {}) {
    super(message);
    this.name = 'BusinessError';
    this.code = code;
    this.details = details;
  }
}

class ValidationError extends Error {
  constructor(message, field = null) {
    super(message);
    this.name = 'ValidationError';
    this.field = field;
  }
}

module.exports = {
  BusinessError,
  ValidationError
};