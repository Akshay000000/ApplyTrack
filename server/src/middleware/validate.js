const ApiError = require('../utils/ApiError');

// Validates req[source] against a zod schema. On success the parsed (trimmed,
// coerced) value is stored on req.valid[source]; handlers read from there.
// Express 5 makes req.query read-only, which is why we do not overwrite it.
const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source] ?? {});
  if (!result.success) {
    const details = result.error.issues.map((i) => ({
      field: i.path.join('.') || null,
      message: i.message,
    }));
    return next(new ApiError(400, 'Validation failed', details));
  }
  req.valid = { ...req.valid, [source]: result.data };
  return next();
};

module.exports = validate;
