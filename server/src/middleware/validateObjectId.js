const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');

// Rejects malformed ids with 400 before Mongoose throws a CastError.
module.exports = (req, _res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return next(new ApiError(400, `"${req.params.id}" is not a valid id`));
  }
  return next();
};
