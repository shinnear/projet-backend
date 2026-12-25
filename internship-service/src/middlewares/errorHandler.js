const mongoose = require('mongoose');
const ApiError = require('../utils/apiError');
module.exports = function errorHandler(err,req,res,next){
  let statusCode=err.statusCode||500, code=err.code||'INTERNAL_ERROR', message=err.message||'Internal server error', details=err.details||[];
  if(err instanceof mongoose.Error.ValidationError){ statusCode=400; code='VALIDATION_ERROR'; details=Object.values(err.errors).map(e=>e.message); }
  else if(err.code===11000){ statusCode=409; code='DUPLICATE_KEY'; message='Duplicate entry'; }
  else if(err instanceof mongoose.Error.CastError){ statusCode=400; code='INVALID_ID'; message='Invalid identifier'; }
  else if(err.code==='LIMIT_FILE_SIZE'){ statusCode=400; code='FILE_TOO_LARGE'; message='Le fichier ne doit pas d├®passer 5 Mo'; }
  else if(err.code==='LIMIT_UNEXPECTED_FILE'){ statusCode=400; code='INVALID_FILE_FIELD'; message='Un seul fichier est accept├®'; }
  if(statusCode>=500) console.error(err);
  res.status(statusCode).json({error:{code,message,details}});
};