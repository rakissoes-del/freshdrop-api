const router = require('express').Router();
const { createOrder, getMyOrders, getOrderById, updateOrderStatus, cancelOrder } = require('../controllers/orderController');
const { protect, restrict } = require('../middlewares/authMiddleware');
const { body } = require('express-validator');
const { validate } = require('../middlewares/validateMiddleware');

const createOrderRules = [
  body('items').isArray({ min:1 }).withMessage('Panier vide'),
  body('items.*.produit_id').notEmpty(),
  body('items.*.quantite').isInt({ min:1 }),
  body('adresse_livraison').notEmpty(),
];

router.use(protect);
router.post('/',           createOrderRules, validate, createOrder);
router.get ('/',           getMyOrders);
router.get ('/:id',        getOrderById);
router.patch('/:id/status',restrict('admin','livreur'), updateOrderStatus);
router.delete('/:id',      cancelOrder);

module.exports = router;
