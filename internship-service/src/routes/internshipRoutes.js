const express=require('express');
const {body}=require('express-validator');
const router=express.Router();
const {authMiddleware,requireRole}=require('../middlewares/authMiddleware');
const noSqlInjection=require('../middlewares/noSqlInjection');
const validate=require('../middlewares/validate');
const c=require('../controllers/internshipController');
const ac=require('../controllers/applicationController');
router.get('/',noSqlInjection,c.listInternships);
router.get('/:id',noSqlInjection,c.getInternship);
router.post('/',authMiddleware,requireRole('EMPLOYER','ADMIN'),noSqlInjection,[body('title').isString().trim().notEmpty(),body('type').isIn(['STAGE_PFE','STAGE_ETE','STAGE_OBSERVATION','ALTERNANCE']),body('deadline').isISO8601(),body('metier').optional({values:'falsy'}).isString().trim().isLength({max:120})],validate,c.createInternship);
router.put('/:id',authMiddleware,requireRole('EMPLOYER','ADMIN'),noSqlInjection,validate,c.updateInternship);
router.patch('/:id/close',authMiddleware,requireRole('EMPLOYER','ADMIN'),noSqlInjection,c.closeInternship);
router.delete('/:id',authMiddleware,requireRole('EMPLOYER','ADMIN'),noSqlInjection,c.deleteInternship);
const applicationValidators=[
  body('coverLetter').optional({values:'falsy'}).isString().isLength({max:4000}),
  body('school').optional({values:'falsy'}).isString().trim().isLength({max:120}),
  body('level').optional({values:'falsy'}).isString().trim().isLength({max:60}),
  body('specialty').optional({values:'falsy'}).isString().trim().isLength({max:120}),
  body('email').optional({values:'falsy'}).isEmail().withMessage('Email invalide'),
  body('phone').optional({values:'falsy'}).matches(/^[+0-9][0-9 ().-]{5,19}$/).withMessage('T├®l├®phone invalide'),
  // Les pi├¿ces jointes upload├®es sont des chemins /uploads/<fichier>.pdf ;
  // un lien externe http(s) reste accept├® pour compatibilit├®.
  body('fullName').optional({values:'falsy'}).isString().trim().isLength({max:120}),
  body('cvUrl').optional({values:'falsy'}).custom(v=>/^\/uploads\/[A-Za-z0-9._-]+$/.test(v)||/^https?:\/\/.+/i.test(v)).withMessage('Lien CV invalide'),
  body('coverLetterUrl').optional({values:'falsy'}).custom(v=>/^\/uploads\/[A-Za-z0-9._-]+$/.test(v)||/^https?:\/\/.+/i.test(v)).withMessage('Lien lettre invalide'),
  body('availability').optional({values:'falsy'}).isISO8601().withMessage('Date de disponibilit├® invalide')
];
router.post('/:id/applications',authMiddleware,requireRole('STUDENT','ADMIN'),noSqlInjection,applicationValidators,validate,ac.createApplication);
router.get('/:id/applications',authMiddleware,requireRole('EMPLOYER','ADMIN'),noSqlInjection,ac.listInternshipApplications);
module.exports=router;