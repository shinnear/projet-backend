const { validationResult } = require('express-validator');
const ApiError = require('../utils/apiError');
module.exports = function validate(req,res,next){
  const errors = validationResult(req);
  if(!errors.isEmpty()) return next(new ApiError(400,'VALIDATION_ERROR','Invalid input',errors.array()));
  next();
};
