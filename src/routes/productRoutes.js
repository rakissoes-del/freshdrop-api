const router = require('express').Router();
const { getProducts, getProductById, createProduct, updateProduct, deleteProduct } = require('../controllers/productController');
const { protect, restrict } = require('../middlewares/authMiddleware');

router.get ('/',    getProducts);
router.get ('/:id', getProductById);
router.post('/',    protect, restrict('admin'), createProduct);
router.put ('/:id', protect, restrict('admin'), updateProduct);
router.delete('/:id', protect, restrict('admin'), deleteProduct);

module.exports = router;
