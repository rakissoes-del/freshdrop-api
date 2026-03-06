const { query } = require('../config/db');
const { v4: uuidv4 } = require('uuid');
const { success, error, paginated } = require('../utils/apiResponse');
const { getIO } = require('../services/socketService');
const logger = require('../utils/logger');

// POST /api/orders  — Créer une commande
const createOrder = async (req, res) => {
  const client = require('../config/db').pool;
  const dbClient = await client.connect();
  try {
    await dbClient.query('BEGIN');

    const { items, adresse_livraison, mode_livraison, code_promo, instructions } = req.body;
    const userId = req.user.id;

    // 1. Calculer le total & vérifier le stock
    let sousTotal = 0;
    for (const item of items) {
      const prod = await dbClient.query(
        'SELECT prix, stock FROM produits WHERE id=$1 AND disponible=true', [item.produit_id]
      );
      if (!prod.rows[0]) throw new Error(`Produit ${item.produit_id} introuvable`);
      if (prod.rows[0].stock < item.quantite) throw new Error(`Stock insuffisant : ${item.produit_id}`);
      sousTotal += prod.rows[0].prix * item.quantite;
    }

    // 2. Appliquer code promo
    let remise = 0;
    if (code_promo) {
      const promoResult = await dbClient.query(
        'SELECT remise_pct FROM codes_promo WHERE code=$1 AND actif=true AND expiration > NOW()',
        [code_promo.toUpperCase()]
      );
      if (promoResult.rows[0]) remise = Math.round(sousTotal * promoResult.rows[0].remise_pct / 100);
    }

    // 3. Frais de livraison
    const fraisLivraison = mode_livraison === 'express' && sousTotal >= 5000 ? 0 : 500;
    const fraisService   = 150;
    const total          = sousTotal - remise + fraisLivraison + fraisService;
    const orderId        = uuidv4();
    const reference      = 'FD-' + new Date().getFullYear() + '-' + Math.floor(10000 + Math.random() * 90000);

    // 4. Insérer la commande
    await dbClient.query(
      `INSERT INTO commandes
         (id, reference, user_id, statut, sous_total, remise, frais_livraison, frais_service, total,
          adresse_livraison, mode_livraison, code_promo, instructions)
       VALUES ($1,$2,$3,'en_attente',$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [orderId, reference, userId, sousTotal, remise, fraisLivraison, fraisService, total,
       JSON.stringify(adresse_livraison), mode_livraison, code_promo, instructions]
    );

    // 5. Insérer les lignes de commande & décrémenter le stock
    for (const item of items) {
      const prod = await dbClient.query('SELECT prix, nom FROM produits WHERE id=$1', [item.produit_id]);
      await dbClient.query(
        `INSERT INTO commande_items (id, commande_id, produit_id, quantite, prix_unitaire, nom_produit)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [uuidv4(), orderId, item.produit_id, item.quantite, prod.rows[0].prix, prod.rows[0].nom]
      );
      await dbClient.query(
        'UPDATE produits SET stock=stock-$1, nb_commandes=nb_commandes+$2 WHERE id=$3',
        [item.quantite, item.quantite, item.produit_id]
      );
    }

    await dbClient.query('COMMIT');
    logger.info(`Commande créée: ${reference} | Total: ${total} FCFA`);

    // Notifier les admins via WebSocket
    const io = getIO();
    if (io) io.to('admins').emit('new_order', { orderId, reference, total });

    return success(res, { orderId, reference, total }, 'Commande créée', 201);
  } catch (err) {
    await dbClient.query('ROLLBACK');
    logger.error('createOrder: ' + err.message);
    return error(res, err.message || 'Erreur création commande');
  } finally {
    dbClient.release();
  }
};

// GET /api/orders  — Liste commandes de l'utilisateur connecté
const getMyOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;
    const result = await query(
      `SELECT c.*, COUNT(ci.id) AS nb_articles
       FROM commandes c
       LEFT JOIN commande_items ci ON c.id = ci.commande_id
       WHERE c.user_id = $1
       GROUP BY c.id
       ORDER BY c.created_at DESC
       LIMIT $2 OFFSET $3`,
      [req.user.id, limit, offset]
    );
    const count = await query('SELECT COUNT(*) FROM commandes WHERE user_id=$1', [req.user.id]);
    return paginated(res, result.rows, parseInt(count.rows[0].count), page, limit);
  } catch (err) {
    return error(res);
  }
};

// GET /api/orders/:id  — Détail d'une commande
const getOrderById = async (req, res) => {
  try {
    const order = await query(
      'SELECT * FROM commandes WHERE id=$1 AND user_id=$2',
      [req.params.id, req.user.id]
    );
    if (!order.rows[0]) return error(res, 'Commande introuvable', 404);

    const items = await query(
      'SELECT * FROM commande_items WHERE commande_id=$1', [req.params.id]
    );
    return success(res, { ...order.rows[0], items: items.rows });
  } catch (err) {
    return error(res);
  }
};

// PATCH /api/orders/:id/status  [admin/livreur]
const updateOrderStatus = async (req, res) => {
  try {
    const { statut } = req.body;
    const validStatuts = ['en_attente','confirme','en_preparation','pris_en_charge','en_livraison','livre','annule'];
    if (!validStatuts.includes(statut)) return error(res, 'Statut invalide', 400);

    const result = await query(
      'UPDATE commandes SET statut=$1, updated_at=NOW() WHERE id=$2 RETURNING *',
      [statut, req.params.id]
    );
    if (!result.rows[0]) return error(res, 'Commande introuvable', 404);

    // Diffuser le statut en temps réel via WebSocket
    const io = getIO();
    if (io) io.to(`order_${req.params.id}`).emit('order_status', { statut, orderId: req.params.id });

    return success(res, result.rows[0], 'Statut mis à jour');
  } catch (err) {
    return error(res);
  }
};

// DELETE /api/orders/:id  — Annuler (client, avant prise en charge)
const cancelOrder = async (req, res) => {
  try {
    const order = await query(
      'SELECT statut FROM commandes WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]
    );
    if (!order.rows[0]) return error(res, 'Commande introuvable', 404);
    if (!['en_attente','confirme'].includes(order.rows[0].statut)) {
      return error(res, 'Annulation impossible après prise en charge', 400);
    }
    await query('UPDATE commandes SET statut=$1 WHERE id=$2', ['annule', req.params.id]);
    return success(res, {}, 'Commande annulée — remboursement sous 24h');
  } catch (err) {
    return error(res);
  }
};

module.exports = { createOrder, getMyOrders, getOrderById, updateOrderStatus, cancelOrder };
