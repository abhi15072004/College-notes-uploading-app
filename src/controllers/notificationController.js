const User = require('../models/User');
const notificationService = require('../services/notificationService');

// @desc    Register FCM token
// @route   POST /api/notifications/register-token
// @access  Private
exports.registerToken = async (req, res, next) => {
  try {
    const { fcmToken } = req.body;

    if (!fcmToken) {
      return res.status(400).json({
        success: false,
        message: 'FCM token is required',
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    await user.addFcmToken(fcmToken);

    res.status(200).json({
      success: true,
      message: 'FCM token registered successfully',
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Unregister FCM token (logout)
// @route   POST /api/notifications/unregister-token
// @access  Private
exports.unregisterToken = async (req, res, next) => {
  try {
    const { fcmToken } = req.body;

    if (!fcmToken) {
      return res.status(400).json({
        success: false,
        message: 'FCM token is required',
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    await user.removeFcmToken(fcmToken);

    res.status(200).json({
      success: true,
      message: 'FCM token unregistered successfully',
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get user notifications
// @route   GET /api/notifications
// @access  Private
exports.getNotifications = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;

    const result = await notificationService.getUserNotifications(req.user.id, page, limit);

    res.status(200).json({
      success: true,
      data: result.notifications,
      pagination: {
        total: result.total,
        unreadCount: result.unreadCount,
        page: result.page,
        pages: result.pages,
      },
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get unread notification count
// @route   GET /api/notifications/unread-count
// @access  Private
exports.getUnreadCount = async (req, res, next) => {
  try {
    const Notification = require('../models/Notification');
    const count = await Notification.countDocuments({
      user: req.user.id,
      read: false,
    });

    res.status(200).json({
      success: true,
      count,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Mark notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
exports.markAsRead = async (req, res, next) => {
  try {
    const notification = await notificationService.markAsRead(req.params.id, req.user.id);

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found',
      });
    }

    res.status(200).json({
      success: true,
      data: notification,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
exports.markAllAsRead = async (req, res, next) => {
  try {
    await notificationService.markAllAsRead(req.user.id);

    res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update notification settings
// @route   PUT /api/notifications/settings
// @access  Private
exports.updateSettings = async (req, res, next) => {
  try {
    const { newNotes, newPapers, newDailyNotes, newInformation } = req.body;

    const user = await User.findByIdAndUpdate(
      req.user.id,
      {
        notificationSettings: {
          newNotes: newNotes !== undefined ? newNotes : true,
          newPapers: newPapers !== undefined ? newPapers : true,
          newDailyNotes: newDailyNotes !== undefined ? newDailyNotes : true,
          newInformation: newInformation !== undefined ? newInformation : true,
        },
      },
      { new: true }
    ).select('notificationSettings');

    res.status(200).json({
      success: true,
      data: user.notificationSettings,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get notification settings
// @route   GET /api/notifications/settings
// @access  Private
exports.getSettings = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('notificationSettings');

    res.status(200).json({
      success: true,
      data: user.notificationSettings || {
        newNotes: true,
        newPapers: true,
        newDailyNotes: true,
        newInformation: true,
      },
    });
  } catch (err) {
    next(err);
  }
};
