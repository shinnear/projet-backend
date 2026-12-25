const Internship = require('../models/Internship');
const jobsClient = require('../services/jobsClient');
const ApiError = require('../utils/apiError');
function isOwnerOrAdmin(i,u){ if(u.role==='ADMIN')return true; return i.employerId===u.userId; }
function escapeRegex(value){ return String(value).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'); }
/** Regex insensible ├á la casse ET aux accents (d├®veloppeur = developpeur). */
function metierRegex(value){
  const plain=String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const variants={a:'[a├á├í├ó├ñ├ú├Ñ]',c:'[c├º]',e:'[e├¿├®├¬├½]',i:'[i├¼├¡├«├»]',n:'[n├▒]',o:'[o├▓├│├┤├Â├Á]',u:'[u├╣├║├╗├╝]'};
  return new RegExp(Array.from(plain).map(ch=>variants[ch]||escapeRegex(ch)).join(''),'i');
}
async function createInternship(req,res,next){
  try {
    const {companyId,title,description,type,domain,metier,skills,region,durationMonths,startDate,remunerated,salary,places,deadline}=req.body;
    const finalCompanyId=companyId||req.user.userId;
    try { await jobsClient.getCompany(finalCompanyId); } catch(e){ throw new ApiError(503,'SERVICE_UNAVAILABLE','Jobs service unavailable'); }
    const i=await Internship.create({companyId:finalCompanyId,employerId:req.user.userId,title,description,type,domain,metier,skills,region,durationMonths,startDate,remunerated,salary,places,deadline});
    res.status(201).json(i);
  } catch(e){ next(e); }
}
async function listInternships(req,res,next){
  try {
    const {status,region,type,domain,metier,search,sort}=req.query;
    const page=Math.max(1,parseInt(req.query.page,10)||1);
    const limit=Math.min(50,Math.max(1,parseInt(req.query.limit,10)||10));
    const filter={};
    if(status)filter.status=status; if(region)filter.region=region; if(type)filter.type=type; if(domain)filter.domain=domain;
    // Recherche par m├®tier : insensible ├á la casse.
    if(metier)filter.metier={$regex:metierRegex(metier)};
    if(search)filter.$text={$search:search};
    const sortOption={}; if(sort){ sort.split(',').forEach(f=>{const dir=f.startsWith('-')?-1:1; sortOption[f.replace(/^-/,'')]=dir;}); } else sortOption.createdAt=-1;
    const [items,total]=await Promise.all([Internship.find(filter).sort(sortOption).skip((page-1)*limit).limit(limit), Internship.countDocuments(filter)]);
    res.json({data:items,meta:{page,limit,total,pages:Math.ceil(total/limit)}});
  } catch(e){ next(e); }
}
async function getInternship(req,res,next){ try{ const i=await Internship.findById(req.params.id); if(!i) throw new ApiError(404,'NOT_FOUND','Internship not found'); res.json(i);}catch(e){next(e);} }
async function updateInternship(req,res,next){
  try{
    const i=await Internship.findById(req.params.id); if(!i) throw new ApiError(404,'NOT_FOUND','Internship not found');
    if(!isOwnerOrAdmin(i,req.user)) throw new ApiError(403,'FORBIDDEN','Not your internship');
    const allowed=['title','description','type','domain','metier','skills','region','durationMonths','startDate','remunerated','salary','places','deadline','status'];
    allowed.forEach(f=>{ if(req.body[f]!==undefined) i[f]=req.body[f]; });
    await i.save(); res.json(i);
  }catch(e){next(e);}
}
async function deleteInternship(req,res,next){
  try{
    const i=await Internship.findById(req.params.id); if(!i) throw new ApiError(404,'NOT_FOUND','Internship not found');
    if(!isOwnerOrAdmin(i,req.user)) throw new ApiError(403,'FORBIDDEN','Not your internship');
    await i.deleteOne(); res.status(204).send();
  }catch(e){next(e);}
}
async function closeInternship(req,res,next){
  try{
    const i=await Internship.findById(req.params.id); if(!i) throw new ApiError(404,'NOT_FOUND','Internship not found');
    if(!isOwnerOrAdmin(i,req.user)) throw new ApiError(403,'FORBIDDEN','Not your internship');
    i.status='CLOSED'; await i.save(); res.json(i);
  }catch(e){next(e);}
}
module.exports={createInternship,listInternships,getInternship,updateInternship,deleteInternship,closeInternship};