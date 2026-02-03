const { getMessaging } = require('../config/firebase');
const User = require('../models/User');
const Notification = require('../models/Notification');

class NotificationService {
  // Send push notification to specific users
  async sendToUsers(userIds, notification, data = {}) {
    const messaging = getMessaging();
    if (!messaging) {
      console.warn('Firebase Messaging not available. Skipping push notification.');
      return { success: false, reason: 'Firebase not configured' };
    }

    try {
      // Get FCM tokens for the users
      const users = await User.find({
        _id: { $in: userIds },
        fcmTokens: { $exists: true, $ne: [] },
      }).select('fcmTokens');

      const tokens = users.flatMap(user => user.fcmTokens || []);

      if (tokens.length === 0) {
        console.log('No FCM tokens found for users');
        return { success: false, reason: 'No tokens found' };
      }

      // Send multicast message
      const message = {
        notification: {
          title: notification.title,
          body: notification.body,
        },
        data: {
          ...data,
          click_action: 'FLUTTER_NOTIFICATION_CLICK',
        },
        tokens: tokens,
      };

      const response = await messaging.sendEachForMulticast(message);

      console.log(`Notifications sent: ${response.successCount} success, ${response.failureCount} failed`);

      // Remove invalid tokens
      if (response.failureCount > 0) {
        const tokensToRemove = [];
        response.responses.forEach((resp, idx) => {
          if (!resp.success && resp.error?.code === 'messaging/invalid-registration-token') {
            tokensToRemove.push(tokens[idx]);
          }
        });

        if (tokensToRemove.length > 0) {
          await User.updateMany(
            { fcmTokens: { $in: tokensToRemove } },
            { $pull: { fcmTokens: { $in: tokensToRemove } } }
          );
        }
      }

      return { success: true, successCount: response.successCount };
    } catch (error) {
      console.error('Error sending push notification:', error);
      return { success: false, reason: error.message };
    }
  }

  // Send notification to all students
  async sendToAllStudents(notification, data = {}) {
    try {
      const students = await User.find({
        role: 'student',
        status: 'active',
        fcmTokens: { $exists: true, $ne: [] },
      }).select('_id');

      const studentIds = students.map(s => s._id);
      return await this.sendToUsers(studentIds, notification, data);
    } catch (error) {
      console.error('Error sending to all students:', error);
      return { success: false, reason: error.message };
    }
  }

  // Send notification to all users (students and teachers)
  async sendToAllUsers(notification, data = {}) {
    try {
      const users = await User.find({
        status: 'active',
        fcmTokens: { $exists: true, $ne: [] },
      }).select('_id');

      const userIds = users.map(u => u._id);
      return await this.sendToUsers(userIds, notification, data);
    } catch (error) {
      console.error('Error sending to all users:', error);
      return { success: false, reason: error.message };
    }
  }

  // Send notification for new content upload
  async notifyNewContent(contentType, content, uploader) {
    const typeLabels = {
      note: 'Note',
      paper: 'Question Paper',
      daily_note: 'Daily Note',
      information: 'Announcement',
    };

    const notification = {
      title: `New ${typeLabels[contentType] || 'Content'} Added`,
      body: `${uploader.name} uploaded: ${content.title}`,
    };

    const data = {
      type: contentType,
      contentId: content._id.toString(),
      subjectId: content.subject?.toString() || '',
      title: content.title,
    };

    // Save notification to database for all active users
    await this.saveNotificationForAllUsers(notification, contentType, content._id);

    // Send push notification
    return await this.sendToAllUsers(notification, data);
  }

  // Save notification record to database
  async saveNotificationForAllUsers(notification, type, relatedContentId) {
    try {
      const users = await User.find({ status: 'active' }).select('_id');

      const notifications = users.map(user => ({
        user: user._id,
        title: notification.title,
        body: notification.body,
        type: type,
        relatedContent: relatedContentId,
        read: false,
      }));

      await Notification.insertMany(notifications);
    } catch (error) {
      console.error('Error saving notifications:', error);
    }
  }

  // Get notifications for a user
  async getUserNotifications(userId, page = 1, limit = 20) {
    const skip = (page - 1) * limit;

    const notifications = await Notification.find({ user: userId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Notification.countDocuments({ user: userId });
    const unreadCount = await Notification.countDocuments({ user: userId, read: false });

    return {
      notifications,
      total,
      unreadCount,
      page,
      pages: Math.ceil(total / limit),
    };
  }

  // Mark notification as read
  async markAsRead(notificationId, userId) {
    return await Notification.findOneAndUpdate(
      { _id: notificationId, user: userId },
      { read: true },
      { new: true }
    );
  }

  // Mark all notifications as read
  async markAllAsRead(userId) {
    return await Notification.updateMany(
      { user: userId, read: false },
      { read: true }
    );
  }
}

module.exports = new NotificationService();
