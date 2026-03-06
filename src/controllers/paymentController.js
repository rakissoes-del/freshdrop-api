const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const { query } = require('../config/db');
const { success, error } = require('../utils/apiResponse');
const logger = require('../utils/logger');

// POST /api/payments/intent — Crée un PaymentIntent Stripe
const createPaymentIntent = async (req, res) => {
  try {
    const { orderId } = req.body;
    const order = await query(
      'SELECT id, reference, total, statut FROM commandes WHERE id=$1 AND user_id=$2',
      [orderId, req.user.id]
    );
    if (!order.rows[0]) return error(res, 'Commande introuvable', 404);
    if (order.rows[0].statut !== 'en_attente') return error(res, 'Commande déjà payée ou annulée', 400);

    const intent = await stripe.paymentIntents.create({
      amount:   Math.round(order.rows[0].total),  // FCFA (entier)
      currency: 'xof',                            // Franc CFA BCEAO
      metadata: { orderId, reference: order.rows[0].reference, userId: req.user.id },
    });

    // Enregistrer le paymentIntentId
    await query('UPDATE commandes SET stripe_payment_intent_id=$1 WHERE id=$2',
      [intent.id, orderId]);

    return success(res, { clientSecret: intent.client_secret, paymentIntentId: intent.id });
  } catch (err) {
    logger.error('createPaymentIntent: ' + err.message);
    return error(res, 'Erreur Stripe: ' + err.message);
  }
};

// POST /api/payments/webhook — Webhook Stripe (raw body)
const handleWebhook = async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    logger.error('Webhook signature invalide: ' + err.message);
    return res.status(400).send('Webhook Error: ' + err.message);
  }

  switch (event.type) {
    case 'payment_intent.succeeded': {
      const pi = event.data.object;
      await query(
        'UPDATE commandes SET statut=$1, paye_le=NOW() WHERE stripe_payment_intent_id=$2',
        ['confirme', pi.id]
      );
      logger.info('Paiement recu: ' + pi.id);
      break;
    }
    case 'payment_intent.payment_failed': {
      const pi = event.data.object;
      await query(
        'UPDATE commandes SET statut=$1 WHERE stripe_payment_intent_id=$2',
        ['echec_paiement', pi.id]
      );
      break;
    }
  }
  res.json({ received: true });
};

// POST /api/payments/mobile-money
const mobileMoneyPayment = async (req, res) => {
  try {
    const { orderId, operateur, telephone } = req.body;
    const order = await query('SELECT total FROM commandes WHERE id=$1 AND user_id=$2',
      [orderId, req.user.id]);
    if (!order.rows[0]) return error(res, 'Commande introuvable', 404);

    // Ici on intégrerait l'API MTN, Moov, Orange, Wave
    // Pour l'instant on simule une référence de transaction
    const txRef = operateur.toUpperCase() + '-' + Date.now();
    await query('UPDATE commandes SET statut=$1, mobile_money_ref=$2 WHERE id=$3',
      ['confirme', txRef, orderId]);

    logger.info(`Mobile Money ${operateur}: commande ${orderId} => ${txRef}`);
    return success(res, { transactionRef: txRef, message: 'Confirmez sur votre téléphone' });
  } catch (err) {
    return error(res, 'Erreur paiement mobile');
  }
};

module.exports = { createPaymentIntent, handleWebhook, mobileMoneyPayment };
