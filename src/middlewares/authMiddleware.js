const jwt    = require('jsonwebtoken');
const { error } = require('../utils/apiResponse');

/**
 * Vérifie le token JWT dans le header Authorization: Bearer <token>
 */
const protect = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return error(res, 'Token manquant ou invalide', 401);
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;   // { id, email, role }
    next();
  } catch (err) {
    return error(res, 'Token expiré ou invalide', 401);
  }
};

/**
 * Restriction par rôle : restrict('admin') ou restrict('admin','livreur')
 */
const restrict = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return error(res, 'Accès refusé : permissions insuffisantes', 403);
  }
  next();
};

module.exports = { protect, restrict };
