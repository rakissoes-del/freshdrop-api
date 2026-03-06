const router = require('express').Router();
const { getDeliveryStatus, updatePosition, assignDelivery } = require('../controllers/deliveryController');
const { protect, restrict } = require('../middlewares/authMiddleware');

router.use(protect);
router.get ('/:orderId',         getDeliveryStatus);
router.post('/update-position',  restrict('livreur'), updatePosition);
router.patch('/:orderId/assign', restrict('admin'),   assignDelivery);

module.exports = router;
