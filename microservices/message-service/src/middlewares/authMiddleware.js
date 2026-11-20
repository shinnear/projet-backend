const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/env');
const ApiError = require('../utils/apiError');
function authMiddleware(req,res,next){
  const h=req.headers.authorization||'';
  const token=h.startsWith('Bearer ')?h.slice(7):null;
  if(!token) return next(new ApiError(401,'UNAUTHORIZED','Missing token'));
  try{
    const d=jwt.verify(token,JWT_SECRET);
    req.user={userId:d.userId||d.sub||d.id, role:d.role, name:d.name||d.email||d.userId, email:d.email||''};
    if(!req.user.userId||!req.user.role) return next(new ApiError(401,'UNAUTHORIZED','Invalid payload'));
    next();
  }catch(e){ next(new ApiError(401,'UNAUTHORIZED','Invalid token')); }
}
function requireRole(...roles){ return (req,res,next)=>{ if(!req.user||!roles.includes(req.user.role)) return next(new ApiError(403,'FORBIDDEN','Insufficient permissions')); next(); }; }
module.exports={authMiddleware,requireRole};