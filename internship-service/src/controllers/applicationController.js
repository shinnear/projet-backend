const Internship=require('../models/Internship');
const Application=require('../models/Application');
const Agreement=require('../models/Agreement');
const {APPLICATION_TRANSITIONS}=require('../utils/constants');
const authClient=require('../services/authClient');
const ApiError=require('../utils/apiError');
function isEmployerOwner(i,u){ if(u.role==='ADMIN')return true; return i.employerId===u.userId; }
async function createApplication(req,res,next){
  try {
    const internship=await Internship.findById(req.params.id); if(!internship) throw new ApiError(404,'NOT_FOUND','Internship not found');
    if(req.user.role!=='STUDENT'&&req.user.role!=='ADMIN') throw new ApiError(403,'FORBIDDEN','Only students can apply');
    const student=await authClient.getUser(req.user.userId);
    if(!student) throw new ApiError(404,'USER_NOT_FOUND','Student account not found');
    if(internship.status!=='OPEN') throw new ApiError(409,'OFFER_CLOSED','Internship is not open');
    if(internship.deadline && new Date(internship.deadline)<new Date()) throw new ApiError(409,'OFFER_EXPIRED','Deadline passed');

    const body=req.body||{};
    const availability=body.availability?new Date(body.availability):null;
    const app=await Application.create({
      internshipId:internship._id,
      studentId:req.user.userId,
      fullName:body.fullName,
      email:body.email,
      phone:body.phone,
      coverLetter:body.coverLetter,
      coverLetterUrl:body.coverLetterUrl,
      school:body.school,
      level:body.level,
      specialty:body.specialty,
      cvUrl:body.cvUrl,
      availability:availability&&!Number.isNaN(availability.getTime())?availability:null
    });
    res.status(201).json(app);
  } catch(e){
    if(e&&e.code===11000) return next(new ApiError(409,'DUPLICATE_APPLICATION','Already applied'));
    next(e);
  }
}
async function listInternshipApplications(req,res,next){
  try{
    const internship=await Internship.findById(req.params.id); if(!internship) throw new ApiError(404,'NOT_FOUND','Internship not found');
    if(!isEmployerOwner(internship,req.user)) throw new ApiError(403,'FORBIDDEN','Not your internship');
    const page=Math.max(1,parseInt(req.query.page,10)||1); const limit=Math.min(50,Math.max(1,parseInt(req.query.limit,10)||10));
    const [items,total]=await Promise.all([Application.find({internshipId:internship._id}).sort({createdAt:-1}).skip((page-1)*limit).limit(limit), Application.countDocuments({internshipId:internship._id})]);
    res.json({data:items,meta:{page,limit,total,pages:Math.ceil(total/limit)}});
  }catch(e){next(e);}
}
async function listMyApplications(req,res,next){
  try{
    const page=Math.max(1,parseInt(req.query.page,10)||1); const limit=Math.min(50,Math.max(1,parseInt(req.query.limit,10)||10));
    const filter={studentId:req.user.userId};
    const [items,total]=await Promise.all([Application.find(filter).sort({createdAt:-1}).skip((page-1)*limit).limit(limit), Application.countDocuments(filter)]);
    res.json({data:items,meta:{page,limit,total,pages:Math.ceil(total/limit)}});
  }catch(e){next(e);}
}
async function listAllApplications(req,res,next){
  try{
    const page=Math.max(1,parseInt(req.query.page,10)||1); const limit=Math.min(50,Math.max(1,parseInt(req.query.limit,10)||10));
    const filter={};
    if(req.query.status) filter.status=req.query.status;
    if(req.query.internshipId) filter.internshipId=req.query.internshipId;
    const [items,total]=await Promise.all([Application.find(filter).sort({createdAt:-1}).skip((page-1)*limit).limit(limit), Application.countDocuments(filter)]);
    res.json({data:items,meta:{page,limit,total,pages:Math.ceil(total/limit)}});
  }catch(e){next(e);}
}
async function updateApplicationStatus(req,res,next){
  try{
    const application=await Application.findById(req.params.id); if(!application) throw new ApiError(404,'NOT_FOUND','Application not found');
    const internship=await Internship.findById(application.internshipId); if(!internship) throw new ApiError(404,'NOT_FOUND','Internship not found');
    if(!isEmployerOwner(internship,req.user)) throw new ApiError(403,'FORBIDDEN','Not your internship');
    const newStatus=req.body.status;
    const allowed=APPLICATION_TRANSITIONS[application.status]||[];
    if(!allowed.includes(newStatus)) throw new ApiError(400,'INVALID_TRANSITION',`Cannot move from ${application.status} to ${newStatus}`);
    if(newStatus==='ACCEPTED'){
      const updated=await Internship.findOneAndUpdate({_id:internship._id,status:'OPEN',places:{$gt:0}},{$inc:{places:-1}},{new:true});
      if(!updated) throw new ApiError(409,'NO_PLACES','No places available');
      application.status='ACCEPTED'; await application.save();
      try {
        await Agreement.create({applicationId:application._id,internshipId:internship._id,studentId:application.studentId,companyId:internship.companyId,status:'DRAFT'});
      } catch(e){
        await Internship.updateOne({_id:internship._id},{$inc:{places:1}});
        application.status='SHORTLISTED'; await application.save();
        throw new ApiError(500,'AGREEMENT_CREATION_FAILED','Failed to create agreement');
      }
      if(updated.places===0){ updated.status='CLOSED'; await updated.save(); }
    } else {
      application.status=newStatus; await application.save();
    }
    res.json(application);
  }catch(e){next(e);}
}
async function withdrawApplication(req,res,next){
  try{
    const application=await Application.findById(req.params.id); if(!application) throw new ApiError(404,'NOT_FOUND','Application not found');
    if(req.user.role!=='ADMIN'&&application.studentId!==req.user.userId) throw new ApiError(403,'FORBIDDEN','Not your application');
    const allowed=APPLICATION_TRANSITIONS[application.status]||[];
    if(!allowed.includes('WITHDRAWN')) throw new ApiError(400,'INVALID_TRANSITION',`Cannot withdraw from ${application.status}`);
    application.status='WITHDRAWN'; await application.save(); res.json(application);
  }catch(e){next(e);}
}
async function updateMeetLink(req,res,next){
  try{
    const application=await Application.findById(req.params.id); if(!application) throw new ApiError(404,'NOT_FOUND','Application not found');
    const internship=await Internship.findById(application.internshipId); if(!internship) throw new ApiError(404,'NOT_FOUND','Internship not found');
    if(!isEmployerOwner(internship,req.user)) throw new ApiError(403,'FORBIDDEN','Not your internship');
    const body=req.body||{};
    if(body.meetLink!==undefined){
      const link=String(body.meetLink||'').trim();
      if(link && !/^https?:\/\/.+/i.test(link)) throw new ApiError(400,'VALIDATION_ERROR','Lien Meet invalide (http/https)');
      application.meetLink=link;
    }
    if(body.meetDate!==undefined){
      if(body.meetDate===null || body.meetDate===''){ application.meetDate=null; }
      else {
        const d=new Date(body.meetDate); if(Number.isNaN(d.getTime())) throw new ApiError(400,'VALIDATION_ERROR','Date Meet invalide');
        application.meetDate=d;
      }
    }
    await application.save();
    res.json(application);
  }catch(e){next(e);}
}
module.exports={createApplication,listInternshipApplications,listMyApplications,listAllApplications,updateApplicationStatus,withdrawApplication,updateMeetLink};