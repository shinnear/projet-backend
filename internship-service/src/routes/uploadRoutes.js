const express = require('express');
const router = express.Router();
const { authMiddleware, requireRole } = require('../middlewares/authMiddleware');
const { upload } = require('../middlewares/upload');
const { uploadFile } = require('../controllers/uploadController');

// Upload d'une pièce jointe (CV ou lettre de motivation au format PDF).
router.post('/', authMiddleware, requireRole('STUDENT', 'ADMIN'), upload.single('file'), uploadFile);

module.exports = router;
