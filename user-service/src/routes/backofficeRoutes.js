const express = require('express');
const router = express.Router();
const {
  getStats,
  toggleActive,
  changeRole,
  hardDeleteUser,
  createUserBackoffice,
  getAllUsers,
} = require('../controllers/userController');
const { authMiddleware, superadminOnly } = require('../middleware/auth');

// All backoffice routes require authentication + superadmin role
router.use(authMiddleware, superadminOnly);

/**
 * GET /backoffice/stats
 * Dashboard: total users, by role, active/inactive counts.
 */
router.get('/backoffice/stats', getStats);

/**
 * GET /backoffice/users
 * Full user list with pagination, search, filter — includes inactive accounts.
 */
router.get('/backoffice/users', getAllUsers);

/**
 * POST /backoffice/users
 * Create any user including superadmin.
 */
router.post('/backoffice/users', createUserBackoffice);

/**
 * PUT /backoffice/users/:id/toggle-active
 * Activate or deactivate an account.
 */
router.put('/backoffice/users/:id/toggle-active', toggleActive);

/**
 * PUT /backoffice/users/:id/role
 * Change a user's role.
 * Body: { role: 'candidat' | 'recruteur' | 'formateur' | 'superadmin' }
 */
router.put('/backoffice/users/:id/role', changeRole);

/**
 * DELETE /backoffice/users/:id
 * Hard delete a user permanently.
 */
router.delete('/backoffice/users/:id', hardDeleteUser);

module.exports = router;
