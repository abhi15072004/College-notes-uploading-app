const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const config = require('../config/env');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please add a name'],
      trim: true,
      maxlength: [50, 'Name cannot be more than 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Please add an email'],
      unique: true,
      lowercase: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        'Please add a valid email',
      ],
    },
    password: {
      type: String,
      required: [true, 'Please add a password'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: ['student', 'teacher'],
      default: 'student',
    },
    status: {
      type: String,
      enum: ['active', 'pending', 'suspended'],
      default: 'active',
    },
    department: {
      type: String,
      trim: true,
      maxlength: [100, 'Department cannot be more than 100 characters'],
    },
    resetPasswordToken: String,
    resetPasswordExpire: Date,
    approvalToken: String,
    // FCM tokens for push notifications (supports multiple devices)
    fcmTokens: [{
      type: String,
    }],
    // Notification preferences
    notificationSettings: {
      newNotes: { type: Boolean, default: true },
      newPapers: { type: Boolean, default: true },
      newDailyNotes: { type: Boolean, default: true },
      newInformation: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
  }
);

// Encrypt password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

// Sign JWT and return
userSchema.methods.getSignedJwtToken = function () {
  return jwt.sign(
    { id: this._id, role: this.role, status: this.status },
    config.jwtSecret,
    { expiresIn: config.jwtExpire }
  );
};

// Match user entered password to hashed password in database
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Generate and hash password reset token
userSchema.methods.getResetPasswordToken = function () {
  // Generate token
  const resetToken = crypto.randomBytes(20).toString('hex');

  // Hash token and set to resetPasswordToken field
  this.resetPasswordToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');

  // Set expire (10 minutes)
  this.resetPasswordExpire = Date.now() + 10 * 60 * 1000;

  return resetToken;
};

// Generate approval token for teacher registration
userSchema.methods.generateApprovalToken = function () {
  const token = crypto.randomBytes(32).toString('hex');
  this.approvalToken = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');
  return token;
};

// Add FCM token (prevents duplicates)
userSchema.methods.addFcmToken = async function (token) {
  if (!this.fcmTokens) {
    this.fcmTokens = [];
  }
  if (!this.fcmTokens.includes(token)) {
    this.fcmTokens.push(token);
    await this.save();
  }
};

// Remove FCM token
userSchema.methods.removeFcmToken = async function (token) {
  if (this.fcmTokens) {
    this.fcmTokens = this.fcmTokens.filter(t => t !== token);
    await this.save();
  }
};

// Remove all FCM tokens (logout from all devices)
userSchema.methods.removeAllFcmTokens = async function () {
  this.fcmTokens = [];
  await this.save();
};

module.exports = mongoose.model('User', userSchema);
