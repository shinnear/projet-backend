const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const User = require('../models/User');
const { sendResetPasswordEmail, sendWelcomeEmail } = require('../services/emailService');
const {
  createKeycloakUser,
  loginKeycloakUser,
  deleteKeycloakUser,
} = require('../services/keycloakService');

// ─── Helpers ────────────────────────────────────────────────────────

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });

const userPublicFields = (user) => ({
  id: user._id,
  nom: user.nom,
  prenom: user.prenom,
  email: user.email,
  role: user.role,
  competences: user.competences,
  avatar: user.avatar,
  isActive: user.isActive,
});

// ─── Auth ────────────────────────────────────────────────────────────

/**
 * POST /auth/register
 */
const register = async (req, res) => {
  try {
    const { nom, prenom, email, password, role, competences } = req.body;

    // Block direct superadmin registration — created only via backoffice
    if (role === 'superadmin') {
      return res.status(403).json({ message: 'Impossible de créer un compte superadmin via register' });
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ message: 'Cet email est déjà utilisé' });
    }

    // Create user in MongoDB
    const user = await User.create({ nom, prenom, email, password, role, competences });
    const token = signToken(user);

    // ── Keycloak (non-blocking) ───────────────────────────────────────
    // Create the matching user in Keycloak. If Keycloak is unavailable or
    // the realm is not yet ready the internal JWT is still returned and the
    // user can log in normally. A background retry/sync can be added later.
    let keycloak = null;
    try {
      const kcId = await createKeycloakUser({
        mongoId:   user._id.toString(),
        email,
        firstName: prenom,
        lastName:  nom,
        password,   // plain-text — Keycloak hashes it independently
        role:      role || 'candidat',
      });

      // Get Keycloak tokens right away so the client can use SSO immediately
      const kcTokens = await loginKeycloakUser(email, password);
      keycloak = { id: kcId, ...kcTokens };
    } catch (kcErr) {
      // Keycloak failure must not break registration
      console.error('[keycloak] register sync failed:', kcErr.response?.data?.errorMessage || kcErr.message);

      // Roll back the Keycloak user if it was partially created
      deleteKeycloakUser(email).catch(() => {});
    }
    // ─────────────────────────────────────────────────────────────────

    // Send welcome email (non-blocking)
    sendWelcomeEmail(email, prenom, role).catch((err) =>
      console.error('[email] Welcome email failed:', err.message)
    );

    res.status(201).json({
      message: 'Inscription réussie',
      token,
      user:     userPublicFields(user),
      keycloak, // null if Keycloak was unreachable
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Cet email est déjà utilisé' });
    }
    res.status(500).json({ message: err.message });
  }
};

/**
 * POST /auth/login
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email et mot de passe requis' });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Identifiants incorrects' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Compte désactivé. Contactez un administrateur.' });
    }

    const token = signToken(user);

    // ── Keycloak (non-blocking) ───────────────────────────────────────
    // Exchange credentials with Keycloak to also return Keycloak tokens.
    // The client may then use the Keycloak access_token for SSO with other
    // OIDC-aware services. The internal JWT remains the primary auth token
    // for this project's own microservices.
    let keycloak = null;
    try {
      keycloak = await loginKeycloakUser(email, password);
    } catch (kcErr) {
      console.error('[keycloak] login token exchange failed:', kcErr.response?.data?.error_description || kcErr.message);
    }
    // ─────────────────────────────────────────────────────────────────

    res.json({
      message:  'Connexion réussie',
      token,
      user:     userPublicFields(user),
      keycloak, // { access_token, refresh_token, expires_in } or null
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Mot de passe oublié ─────────────────────────────────────────────

/**
 * POST /auth/forgot-password
 * Generates a reset token and (in a real app) sends it by email.
 * For this project we return the token directly in the response
 * since there is no email service configured.
 */
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: "L'email est requis" });

    const user = await User.findOne({ email });

    // Always return 200 to avoid email enumeration
    if (!user) {
      return res.json({ message: 'Si cet email existe, un lien de réinitialisation a été envoyé.' });
    }

    // Generate a secure random token
    const resetToken = crypto.randomBytes(32).toString('hex');

    // Store hashed version in DB (never store plain token)
    user.resetPasswordToken   = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes
    await user.save({ validateBeforeSave: false });

    // Build the reset URL the user will click in the email
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:80';
    const resetUrl    = `${frontendUrl}/reset-password?token=${resetToken}`;

    // Send email via Mailtrap
    try {
      await sendResetPasswordEmail(user.email, user.prenom, resetUrl);
    } catch (emailErr) {
      // If email fails, clear the token so the user can try again
      user.resetPasswordToken   = undefined;
      user.resetPasswordExpires = undefined;
      await user.save({ validateBeforeSave: false });
      console.error('[email] Reset email failed:', emailErr.message);
      return res.status(500).json({ message: "Erreur lors de l'envoi de l'email. Réessayez plus tard." });
    }

    res.json({ message: 'Un lien de réinitialisation a été envoyé à votre adresse email.' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * POST /auth/reset-password
 * Body: { token, newPassword }
 */
const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) {
      return res.status(400).json({ message: 'Token et nouveau mot de passe requis' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Le mot de passe doit comporter au moins 6 caractères' });
    }

    // Hash the incoming token and compare with stored hash
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      resetPasswordToken:   hashedToken,
      resetPasswordExpires: { $gt: Date.now() }, // not expired
    });

    if (!user) {
      return res.status(400).json({ message: 'Token invalide ou expiré' });
    }

    // Update password and clear reset fields
    user.password             = newPassword; // pre-save hook hashes it
    user.resetPasswordToken   = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    const jwtToken = signToken(user);
    res.json({ message: 'Mot de passe réinitialisé avec succès', token: jwtToken });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * PUT /auth/change-password
 * Authenticated user changes their own password.
 * Body: { currentPassword, newPassword }
 */
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Mot de passe actuel et nouveau mot de passe requis' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'Le nouveau mot de passe doit comporter au moins 6 caractères' });
    }

    const user = await User.findById(req.user.id).select('+password');
    if (!user) return res.status(404).json({ message: 'Utilisateur non trouvé' });

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ message: 'Mot de passe actuel incorrect' });
    }

    user.password = newPassword;
    await user.save();

    res.json({ message: 'Mot de passe modifié avec succès' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Users (self) ────────────────────────────────────────────────────

/**
 * GET /users/:id
 */
const getUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Utilisateur non trouvé' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * GET /users
 * Pagination + recherche (nom/prenom/email) + filtres (role, isActive)
 *
 * Query params:
 *   page         (default 1)
 *   limit        (default 10, max 100)
 *   search       full-text search on nom, prenom, email
 *   role         candidat | recruteur | formateur | superadmin
 *   isActive     true | false
 *   sortBy       createdAt | nom | email (default createdAt)
 *   sortOrder    asc | desc (default desc)
 */
const getAllUsers = async (req, res) => {
  try {
    const {
      page      = 1,
      limit     = 10,
      search,
      role,
      isActive,
      sortBy    = 'createdAt',
      sortOrder = 'desc',
    } = req.query;

    const filter = {};

    // Only superadmin can see deactivated accounts
    if (req.user.role !== 'superadmin') {
      filter.isActive = true;
    } else if (isActive !== undefined) {
      filter.isActive = isActive === 'true';
    }

    // Role filter
    if (role) filter.role = role;

    // Search: text index on nom + prenom + email
    if (search) {
      filter.$or = [
        { nom:    { $regex: search, $options: 'i' } },
        { prenom: { $regex: search, $options: 'i' } },
        { email:  { $regex: search, $options: 'i' } },
      ];
    }

    const allowedSortFields = ['createdAt', 'nom', 'prenom', 'email'];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
    const sort = { [sortField]: sortOrder === 'asc' ? 1 : -1 };

    const pageNum  = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const skip     = (pageNum - 1) * limitNum;

    const [users, total] = await Promise.all([
      User.find(filter).select('-password').sort(sort).skip(skip).limit(limitNum),
      User.countDocuments(filter),
    ]);

    res.json({
      total,
      page:  pageNum,
      limit: limitNum,
      pages: Math.ceil(total / limitNum),
      users,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * PUT /users/:id
 * User updates their own profile.
 */
const updateUser = async (req, res) => {
  try {
    const isSelf       = req.user.id === req.params.id;
    const isSuperadmin = req.user.role === 'superadmin';

    if (!isSelf && !isSuperadmin) {
      return res.status(403).json({ message: 'Vous ne pouvez modifier que votre propre profil' });
    }

    const allowedFields = ['nom', 'prenom', 'avatar', 'competences'];
    const updates = {};
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const user = await User.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!user) return res.status(404).json({ message: 'Utilisateur non trouvé' });
    res.json({ message: 'Profil mis à jour', user });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * DELETE /users/:id
 * Soft-delete — sets isActive = false.
 * User can deactivate own account, superadmin can deactivate anyone.
 */
const deleteUser = async (req, res) => {
  try {
    const isSelf       = req.user.id === req.params.id;
    const isSuperadmin = req.user.role === 'superadmin';

    if (!isSelf && !isSuperadmin) {
      return res.status(403).json({ message: 'Accès refusé' });
    }

    await User.findByIdAndUpdate(req.params.id, { isActive: false });
    res.json({ message: 'Compte désactivé avec succès' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Backoffice (superadmin only) ────────────────────────────────────

/**
 * GET /backoffice/stats
 * Dashboard stats: total users, breakdown by role, active vs inactive.
 */
const getStats = async (req, res) => {
  try {
    const [total, byRole, active, inactive] = await Promise.all([
      User.countDocuments(),
      User.aggregate([
        { $group: { _id: '$role', count: { $sum: 1 } } },
        { $sort:  { _id: 1 } },
      ]),
      User.countDocuments({ isActive: true }),
      User.countDocuments({ isActive: false }),
    ]);

    const roleBreakdown = {};
    byRole.forEach((r) => { roleBreakdown[r._id] = r.count; });

    res.json({
      total,
      active,
      inactive,
      byRole: roleBreakdown,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * PUT /backoffice/users/:id/toggle-active
 * Activate or deactivate any account.
 */
const toggleActive = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Utilisateur non trouvé' });

    // Superadmin cannot deactivate themselves
    if (user._id.toString() === req.user.id) {
      return res.status(400).json({ message: 'Vous ne pouvez pas désactiver votre propre compte superadmin' });
    }

    user.isActive = !user.isActive;
    await user.save({ validateBeforeSave: false });

    res.json({
      message: `Compte ${user.isActive ? 'activé' : 'désactivé'} avec succès`,
      user: userPublicFields(user),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * PUT /backoffice/users/:id/role
 * Change the role of any user.
 * Body: { role: 'candidat' | 'recruteur' | 'formateur' | 'superadmin' }
 */
const changeRole = async (req, res) => {
  try {
    const { role } = req.body;
    const allowedRoles = ['candidat', 'recruteur', 'formateur', 'superadmin'];
    if (!role || !allowedRoles.includes(role)) {
      return res.status(400).json({ message: `Rôle invalide. Valeurs: ${allowedRoles.join(', ')}` });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true, runValidators: true }
    );
    if (!user) return res.status(404).json({ message: 'Utilisateur non trouvé' });

    res.json({ message: `Rôle mis à jour → ${role}`, user: userPublicFields(user) });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * DELETE /backoffice/users/:id
 * Hard delete a user from the database (superadmin only).
 */
const hardDeleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Utilisateur non trouvé' });

    if (user._id.toString() === req.user.id) {
      return res.status(400).json({ message: 'Vous ne pouvez pas supprimer votre propre compte superadmin' });
    }

    await user.deleteOne();
    res.json({ message: 'Utilisateur supprimé définitivement' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * POST /backoffice/users
 * Create any user including superadmin (backoffice only).
 */
const createUserBackoffice = async (req, res) => {
  try {
    const { nom, prenom, email, password, role, competences } = req.body;

    const existing = await User.findOne({ email });
    if (existing) return res.status(409).json({ message: 'Cet email est déjà utilisé' });

    const user = await User.create({ nom, prenom, email, password, role, competences });
    res.status(201).json({ message: 'Utilisateur créé', user: userPublicFields(user) });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Cet email est déjà utilisé' });
    }
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  register,
  login,
  forgotPassword,
  resetPassword,
  changePassword,
  getUser,
  getAllUsers,
  updateUser,
  deleteUser,
  getStats,
  toggleActive,
  changeRole,
  hardDeleteUser,
  createUserBackoffice,
};
