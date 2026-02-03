const crypto = require('crypto');
const User = require('../models/User');
const sendEmail = require('../utils/sendEmail');
const config = require('../config/env');

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res, next) => {
  try {
    const { name, email, password, role, department } = req.body;

    // Determine status based on role
    // Teachers require approval, students are active immediately
    const status = role === 'teacher' ? 'pending' : 'active';

    // Create user
    const user = await User.create({
      name,
      email,
      password,
      role: role || 'student',
      status,
      department: role === 'teacher' ? department : undefined,
    });

    // If teacher, send approval email to admin
    if (role === 'teacher') {
      try {
        const approvalToken = user.generateApprovalToken();
        await user.save({ validateBeforeSave: false });

        // Create approval URL
        const approvalUrl = `${req.protocol}://${req.get('host')}/api/auth/approve-teacher/${approvalToken}`;

        const htmlMessage = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #1565C0;">New Teacher Registration Request</h2>
            <p>A new teacher has requested to register on Student Portal.</p>

            <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
              <h3 style="margin-top: 0; color: #333;">Teacher Details:</h3>
              <p><strong>Name:</strong> ${name}</p>
              <p><strong>Email:</strong> ${email}</p>
              <p><strong>Department:</strong> ${department || 'Not specified'}</p>
              <p><strong>Registered At:</strong> ${new Date().toLocaleString()}</p>
            </div>

            <p>Click the button below to approve this teacher:</p>

            <a href="${approvalUrl}" style="display: inline-block; background-color: #4CAF50; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: bold; margin: 10px 0;">
              ✓ Approve Teacher
            </a>

            <p style="color: #666; font-size: 12px; margin-top: 30px;">
              If the button doesn't work, copy and paste this link in your browser:<br>
              <a href="${approvalUrl}">${approvalUrl}</a>
            </p>

            <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
            <p style="color: #999; font-size: 11px;">
              This email was sent from Student Portal Admin System.
            </p>
          </div>
        `;

        await sendEmail({
          email: config.adminEmail,
          subject: `[Action Required] New Teacher Registration: ${name}`,
          message: `New teacher registration request:\n\nName: ${name}\nEmail: ${email}\nDepartment: ${department || 'Not specified'}\n\nApprove here: ${approvalUrl}`,
          html: htmlMessage,
        });

        console.log(`Approval email sent to admin for teacher: ${email}`);
      } catch (emailErr) {
        console.error('Failed to send approval email:', emailErr);
        // Don't fail registration if email fails, admin can approve manually
      }
    }

    sendTokenResponse(user, 201, res);
  } catch (err) {
    next(err);
  }
};

// @desc    Approve teacher registration
// @route   GET /api/auth/approve-teacher/:token
// @access  Public (with token)
exports.approveTeacher = async (req, res, next) => {
  try {
    // Hash the token from URL
    const approvalToken = crypto
      .createHash('sha256')
      .update(req.params.token)
      .digest('hex');

    // Find user with this approval token
    const user = await User.findOne({
      approvalToken,
      role: 'teacher',
      status: 'pending',
    });

    if (!user) {
      return res.status(400).send(`
        <html>
          <head>
            <title>Invalid Link</title>
            <style>
              body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; background: #f5f5f5; }
              .card { background: white; padding: 40px; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.1); text-align: center; max-width: 400px; }
              .icon { font-size: 48px; margin-bottom: 20px; }
              h1 { color: #f44336; margin-bottom: 10px; }
              p { color: #666; }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="icon">❌</div>
              <h1>Invalid or Expired Link</h1>
              <p>This approval link is invalid or the teacher has already been approved.</p>
            </div>
          </body>
        </html>
      `);
    }

    // Approve the teacher
    user.status = 'active';
    user.approvalToken = undefined;
    await user.save({ validateBeforeSave: false });

    // Send confirmation email to teacher
    try {
      const htmlMessage = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #4CAF50;">🎉 Your Account Has Been Approved!</h2>
          <p>Dear ${user.name},</p>
          <p>Great news! Your teacher account on Student Portal has been approved.</p>
          <p>You can now log in and start uploading notes, question papers, and other materials for your students.</p>

          <div style="background-color: #E8F5E9; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <p style="margin: 0;"><strong>Email:</strong> ${user.email}</p>
          </div>

          <p>Thank you for joining Student Portal!</p>

          <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;">
          <p style="color: #999; font-size: 11px;">
            This email was sent from Student Portal.
          </p>
        </div>
      `;

      await sendEmail({
        email: user.email,
        subject: 'Your Teacher Account Has Been Approved - Student Portal',
        message: `Dear ${user.name},\n\nYour teacher account on Student Portal has been approved. You can now log in and start uploading content.\n\nThank you!`,
        html: htmlMessage,
      });
    } catch (emailErr) {
      console.error('Failed to send approval confirmation to teacher:', emailErr);
    }

    // Return success page
    res.status(200).send(`
      <html>
        <head>
          <title>Teacher Approved</title>
          <style>
            body { font-family: Arial, sans-serif; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); }
            .card { background: white; padding: 40px; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.2); text-align: center; max-width: 400px; }
            .icon { font-size: 48px; margin-bottom: 20px; }
            h1 { color: #4CAF50; margin-bottom: 10px; }
            p { color: #666; margin-bottom: 5px; }
            .name { font-weight: bold; color: #333; font-size: 18px; }
            .email { color: #888; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="icon">✅</div>
            <h1>Teacher Approved!</h1>
            <p class="name">${user.name}</p>
            <p class="email">${user.email}</p>
            <p style="margin-top: 20px;">The teacher can now log in to Student Portal.</p>
          </div>
        </body>
      </html>
    `);
  } catch (err) {
    next(err);
  }
};

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    // Validate email & password
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an email and password',
      });
    }

    // Check for user
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    // Check if account is suspended
    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended. Please contact support.',
      });
    }

    // Check if password matches
    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    sendTokenResponse(user, 200, res);
  } catch (err) {
    next(err);
  }
};

// @desc    Get current logged in user
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = async (req, res, next) => {
  try {
    const user = await User.findOne({ email: req.body.email });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'There is no user with that email',
      });
    }

    // Get reset token
    const resetToken = user.getResetPasswordToken();

    await user.save({ validateBeforeSave: false });

    // Create reset URL
    const resetUrl = `${config.frontendUrl}/reset-password/${resetToken}`;

    const message = `You are receiving this email because you (or someone else) has requested the reset of a password. Please use the following link to reset your password:\n\n${resetUrl}\n\nThis link will expire in 10 minutes.`;

    try {
      await sendEmail({
        email: user.email,
        subject: 'Password Reset Request',
        message,
      });

      res.status(200).json({
        success: true,
        message: 'Email sent',
      });
    } catch (err) {
      console.error(err);
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;

      await user.save({ validateBeforeSave: false });

      return res.status(500).json({
        success: false,
        message: 'Email could not be sent',
      });
    }
  } catch (err) {
    next(err);
  }
};

// @desc    Reset password
// @route   POST /api/auth/reset-password/:resettoken
// @access  Public
exports.resetPassword = async (req, res, next) => {
  try {
    // Get hashed token
    const resetPasswordToken = crypto
      .createHash('sha256')
      .update(req.params.resettoken)
      .digest('hex');

    const user = await User.findOne({
      resetPasswordToken,
      resetPasswordExpire: { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired token',
      });
    }

    // Set new password
    user.password = req.body.password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    sendTokenResponse(user, 200, res);
  } catch (err) {
    next(err);
  }
};

// @desc    Get all pending teachers (for admin)
// @route   GET /api/auth/pending-teachers
// @access  Private (Admin only - for future use)
exports.getPendingTeachers = async (req, res, next) => {
  try {
    const teachers = await User.find({
      role: 'teacher',
      status: 'pending',
    }).select('-password');

    res.status(200).json({
      success: true,
      count: teachers.length,
      data: teachers,
    });
  } catch (err) {
    next(err);
  }
};

// Helper function to get token from model, create cookie and send response
const sendTokenResponse = (user, statusCode, res) => {
  const token = user.getSignedJwtToken();

  res.status(statusCode).json({
    success: true,
    token,
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      department: user.department,
    },
  });
};
