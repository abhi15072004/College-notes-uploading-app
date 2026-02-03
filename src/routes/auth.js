const express = require('express');
const {
  register,
  login,
  getMe,
  forgotPassword,
  resetPassword,
  approveTeacher,
  getPendingTeachers,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password/:resettoken', resetPassword);

// Teacher approval routes
router.get('/approve-teacher/:token', approveTeacher);
router.get('/pending-teachers', protect, getPendingTeachers);

module.exports = router;
