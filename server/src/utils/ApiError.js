// An error we throw on purpose. The error handler turns it into a JSON
// response with this status code instead of a generic 500.
class ApiError extends Error {
  constructor(statusCode, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

module.exports = ApiError;
