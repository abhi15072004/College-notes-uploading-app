const express = require('express');
const {
  registerToken,
  unregisterToken,
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  updateSettings,
  getSettings,
} = require('../controllers/notificationController');
const { protect } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(protect);

// Token management
router.post('/register-token', registerToken);
router.post('/unregister-token', unregisterToken);

// Notifications
router.get('/', getNotifications);
router.get('/unread-count', getUnreadCount);
router.put('/read-all', markAllAsRead);
router.put('/:id/read', markAsRead);

// Settings
router.get('/settings', getSettings);
router.put('/settings', updateSettings);

module.exports = router;
