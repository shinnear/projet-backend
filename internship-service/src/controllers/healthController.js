function health(req,res){ res.status(200).json({status:'UP',service:'internship-service'}); }
module.exports={health};
