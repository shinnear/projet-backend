function hasDangerousKey(obj,seen=new WeakSet()){ if(!obj||typeof obj!=='object')return false; if(seen.has(obj))return false; seen.add(obj); for(const k of Object.keys(obj)){ if(k.startsWith('$'))return true; if(hasDangerousKey(obj[k],seen))return true;} return false;}
function noSqlInjection(req,res,next){ if(hasDangerousKey(req.body)||hasDangerousKey(req.query)||hasDangerousKey(req.params)) return res.status(400).json({error:{code:'NOSQL_INJECTION',message:'Invalid payload',details:[]}}); next();}
module.exports=noSqlInjection;
