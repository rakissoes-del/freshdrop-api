const { query } = require('../config/db');
const bcrypt = require('bcryptjs');
const { success, error } = require('../utils/apiResponse');

// GET /api/users/profile
const getProfile = async (req, res) => {
  try {
    const result = await query(
      'SELECT id,nom,prenom,email,telephone,role,adresse,created_at FROM users WHERE id=$1',
      [req.user.id]
    );
    return success(res, result.rows[0]);
  } catch (err) { return error(res); }
};

// PUT /api/users/profile
const updateProfile = async (req, res) => {
  try {
    const { nom, prenom, telephone, adresse } = req.body;
    const result = await query(
      'UPDATE users SET nom=$1,prenom=$2,telephone=$3,adresse=$4,updated_at=NOW() WHERE id=$5 RETURNING *',
      [nom, prenom, telephone, JSON.stringify(adresse), req.user.id]
    );
    const { password_hash, refresh_token, ...safe } = result.rows[0];
    return success(res, safe, 'Profil mis à jour');
  } catch (err) { return error(res); }
};

// PUT /api/users/password
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const result = await query('SELECT password_hash FROM users WHERE id=$1', [req.user.id]);
    const valid = await bcrypt.compare(currentPassword, result.rows[0].password_hash);
    if (!valid) return error(res, 'Mot de passe actuel incorrect', 400);
    const hash = await bcrypt.hash(newPassword, 12);
    await query('UPDATE users SET password_hash=$1 WHERE id=$2', [hash, req.user.id]);
    return success(res, {}, 'Mot de passe mis à jour');
  } catch (err) { return error(res); }
};

// GET /api/users  [admin only]
const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, role } = req.query;
    const offset = (page - 1) * limit;
    const params = role ? [role, limit, offset] : [limit, offset];
    const where  = role ? 'WHERE role=$1' : '';
    const result = await query(
      `SELECT id,nom,prenom,email,telephone,role,created_at FROM users ${where}
       ORDER BY created_at DESC LIMIT $${params.length-1} OFFSET $${params.length}`,
      params
    );
    return success(res, result.rows);
  } catch (err) { return error(res); }
};

module.exports = { getProfile, updateProfile, changePassword, getAllUsers };
