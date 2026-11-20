const express=require('express');
const router=express.Router();
const c=require('../controllers/healthController');
router.get('/',c.health);
router.get('/health',c.health);
module.exports=router;
