const express = require('express');
const router = express.Router();
const { authMiddleware } = require('../middlewares/authMiddleware');
const c = require('../controllers/threadController');

router.get('/threads', authMiddleware, c.listThreads);
router.post('/threads', authMiddleware, c.createThread);
router.get('/threads/:id', authMiddleware, c.getThread);
router.post('/threads/:id/messages', authMiddleware, c.sendMessage);

module.exports = router;