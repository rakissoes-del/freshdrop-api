const router = require('express').Router();
const { createPaymentIntent, handleWebhook, mobileMoneyPayment } = require('../controllers/paymentController');
const { protect } = require('../middlewares/authMiddleware');

router.post('/webhook',      handleWebhook);          // raw body — avant express.json
router.post('/intent',       protect, createPaymentIntent);
router.post('/mobile-money', protect, mobileMoneyPayment);

module.exports = router;
