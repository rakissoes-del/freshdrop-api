const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { query } = require('../config/db');
const { success, error } = require('../utils/apiResponse');
const logger = require('../utils/logger');

// ── Génération tokens ──────────────────────────────────────
const signAccessToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

const signRefreshToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  });

// ── POST /api/auth/register ────────────────────────────────
const register = async (req, res) => {
  try {
    const { nom, prenom, email, password, telephone, role = 'client' } = req.body;

    // Vérifier si l'email existe déjà
    const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return error(res, 'Cet email est déjà utilisé', 409);
    }

    // Hasher le mot de passe
    const passwordHash = await bcrypt.hash(password, 12);

    // Créer l'utilisateur
    const result = await query(
      `INSERT INTO users (id, nom, prenom, email, password_hash, telephone, role)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING id, nom, prenom, email, role, created_at`,
      [uuidv4(), nom, prenom, email, passwordHash, telephone, role]
    );

    const user = result.rows[0];
    const accessToken  = signAccessToken(user);
    const refreshToken = signRefreshToken(user.id);

    // Stocker le refresh token en BDD
    await query(
      'UPDATE users SET refresh_token = $1 WHERE id = $2',
      [refreshToken, user.id]
    );

    logger.info(`Nouvel utilisateur inscrit: ${email} [${role}]`);
    return success(res, { user, accessToken, refreshToken }, 'Inscription réussie', 201);
  } catch (err) {
    logger.error('register: ' + err.message);
    return error(res, 'Erreur lors de l\'inscription');
  }
};

// ── POST /api/auth/login ───────────────────────────────────
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Récupérer l'utilisateur avec son hash
    const result = await query(
      'SELECT id, nom, prenom, email, password_hash, role FROM users WHERE email = $1',
      [email]
    );
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return error(res, 'Email ou mot de passe incorrect', 401);
    }

    const accessToken  = signAccessToken(user);
    const refreshToken = signRefreshToken(user.id);

    await query('UPDATE users SET refresh_token=$1, last_login=NOW() WHERE id=$2',
      [refreshToken, user.id]);

    const { password_hash, ...userSafe } = user;
    logger.info(`Connexion: ${email}`);
    return success(res, { user: userSafe, accessToken, refreshToken }, 'Connexion réussie');
  } catch (err) {
    logger.error('login: ' + err.message);
    return error(res, 'Erreur lors de la connexion');
  }
};

// ── POST /api/auth/refresh ─────────────────────────────────
const refreshToken = async (req, res) => {
  try {
    const { refreshToken: token } = req.body;
    if (!token) return error(res, 'Refresh token manquant', 401);

    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    const result  = await query(
      'SELECT id, nom, prenom, email, role, refresh_token FROM users WHERE id=$1',
      [decoded.id]
    );
    const user = result.rows[0];

    if (!user || user.refresh_token !== token) {
      return error(res, 'Refresh token invalide', 401);
    }

    const newAccessToken  = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user.id);

    await query('UPDATE users SET refresh_token=$1 WHERE id=$2', [newRefreshToken, user.id]);
    return success(res, { accessToken: newAccessToken, refreshToken: newRefreshToken }, 'Token renouvelé');
  } catch (err) {
    return error(res, 'Refresh token expiré', 401);
  }
};

// ── POST /api/auth/logout ──────────────────────────────────
const logout = async (req, res) => {
  try {
    await query('UPDATE users SET refresh_token=NULL WHERE id=$1', [req.user.id]);
    return success(res, {}, 'Déconnexion réussie');
  } catch (err) {
    return error(res);
  }
};

// ── GET /api/auth/me ───────────────────────────────────────
const getMe = async (req, res) => {
  try {
    const result = await query(
      'SELECT id, nom, prenom, email, telephone, role, adresse, created_at FROM users WHERE id=$1',
      [req.user.id]
    );
    if (!result.rows[0]) return error(res, 'Utilisateur introuvable', 404);
    return success(res, result.rows[0]);
  } catch (err) {
    return error(res);
  }
};

module.exports = { register, login, refreshToken, logout, getMe };
