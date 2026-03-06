const router = require('express').Router();
const { getProfile, updateProfile, changePassword, getAllUsers } = require('../controllers/userController');
const { protect, restrict } = require('../middlewares/authMiddleware');

router.use(protect);
router.get ('/profile',  getProfile);
router.put ('/profile',  updateProfile);
router.put ('/password', changePassword);
router.get ('/',         restrict('admin'), getAllUsers);

module.exports = router;
