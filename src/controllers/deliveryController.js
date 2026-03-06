const { query } = require('../config/db');
const { v4: uuidv4 } = require('uuid');
const { success, error } = require('../utils/apiResponse');
const { getIO } = require('../services/socketService');
const logger = require('../utils/logger');

// GET /api/delivery/:orderId — Position livreur
const getDeliveryStatus = async (req, res) => {
  try {
    const result = await query(
      `SELECT l.nom, l.prenom, l.telephone, l.note_moyenne,
              t.latitude, t.longitude, t.updated_at,
              c.statut, c.eta_minutes
       FROM commandes c
       LEFT JOIN livreurs l ON c.livreur_id = l.id
       LEFT JOIN tracking_livreurs t ON c.livreur_id = t.livreur_id
       WHERE c.id = $1 AND c.user_id = $2`,
      [req.params.orderId, req.user.id]
    );
    if (!result.rows[0]) return error(res, 'Commande introuvable', 404);
    return success(res, result.rows[0]);
  } catch (err) {
    return error(res);
  }
};

// POST /api/delivery/update-position  [livreur]
const updatePosition = async (req, res) => {
  try {
    const { latitude, longitude, orderId } = req.body;
    const livreurId = req.user.id;

    // Upsert position
    await query(
      `INSERT INTO tracking_livreurs (id, livreur_id, latitude, longitude, updated_at)
       VALUES ($1,$2,$3,$4,NOW())
       ON CONFLICT (livreur_id) DO UPDATE
       SET latitude=$3, longitude=$4, updated_at=NOW()`,
      [uuidv4(), livreurId, latitude, longitude]
    );

    // Calculer ETA approximatif (à remplacer par Google Maps Distance Matrix)
    const etaMinutes = Math.floor(Math.random() * 10) + 2;
    await query('UPDATE commandes SET eta_minutes=$1 WHERE id=$2', [etaMinutes, orderId]);

    // Diffuser en temps réel via WebSocket
    const io = getIO();
    if (io) {
      io.to(`order_${orderId}`).emit('livreur_position', {
        latitude, longitude, etaMinutes, updatedAt: new Date(),
      });
    }
    return success(res, { latitude, longitude, etaMinutes });
  } catch (err) {
    logger.error('updatePosition: ' + err.message);
    return error(res);
  }
};

// PATCH /api/delivery/:orderId/assign  [admin]
const assignDelivery = async (req, res) => {
  try {
    const { livreurId } = req.body;
    await query(
      'UPDATE commandes SET livreur_id=$1, statut=$2 WHERE id=$3',
      [livreurId, 'pris_en_charge', req.params.orderId]
    );
    const io = getIO();
    if (io) io.to(`order_${req.params.orderId}`).emit('order_status', { statut: 'pris_en_charge' });
    return success(res, {}, 'Livreur assigné');
  } catch (err) {
    return error(res);
  }
};

module.exports = { getDeliveryStatus, updatePosition, assignDelivery };
