const express = require('express');
const router = express.Router();
const {
  register,
  login,
  forgotPassword,
  resetPassword,
  changePassword,
  getUser,
  getAllUsers,
  updateUser,
  deleteUser,
} = require('../controllers/userController');
const { authMiddleware } = require('../middleware/auth');

// ── Auth (public) ──────────────────────────────────────────────────
router.post('/auth/register',        register);
router.post('/auth/login',           login);
router.post('/auth/forgot-password', forgotPassword);
router.post('/auth/reset-password',  resetPassword);

// ── Auth (protected) ───────────────────────────────────────────────
router.put('/auth/change-password', authMiddleware, changePassword);

// ── Users (protected) ──────────────────────────────────────────────
// GET /users?page=1&limit=10&search=alice&role=candidat&isActive=true&sortBy=nom&sortOrder=asc
router.get('/users',     authMiddleware, getAllUsers);
router.get('/users/:id', authMiddleware, getUser);
router.put('/users/:id', authMiddleware, updateUser);
router.delete('/users/:id', authMiddleware, deleteUser);

module.exports = router;
