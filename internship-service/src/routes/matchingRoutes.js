const express = require('express');
const router = express.Router();
const { authMiddleware, requireRole } = require('../middlewares/authMiddleware');
const { upload } = require('../middlewares/upload');
const { matchCv } = require('../controllers/matchingController');

router.post('/cv', authMiddleware, requireRole('STUDENT', 'ADMIN'), upload.single('cv'), matchCv);

module.exports = router;