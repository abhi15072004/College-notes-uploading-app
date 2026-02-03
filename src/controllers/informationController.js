const Information = require('../models/Information');
const Subject = require('../models/Subject');
const User = require('../models/User');
const { deleteFromR2 } = require('../config/r2');
const notificationService = require('../services/notificationService');

// @desc    Get all information
// @route   GET /api/information
// @access  Private
exports.getInformation = async (req, res, next) => {
  try {
    let query = {};

    if (req.query.subject) {
      query.subject = req.query.subject;
    }

    if (req.query.semester) {
      query.semester = parseInt(req.query.semester);
    }

    const information = await Information.find(query)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name')
      .sort({ priority: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: information.length,
      data: information,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single information
// @route   GET /api/information/:id
// @access  Private
exports.getInformationById = async (req, res, next) => {
  try {
    const information = await Information.findById(req.params.id)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name');

    if (!information) {
      return res.status(404).json({
        success: false,
        message: 'Information not found',
      });
    }

    res.status(200).json({
      success: true,
      data: information,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create information
// @route   POST /api/information
// @access  Private (Teacher only)
exports.createInformation = async (req, res, next) => {
  try {
    const subject = await Subject.findById(req.body.subject);
    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found',
      });
    }

    const infoData = {
      title: req.body.title,
      content: req.body.content,
      subject: req.body.subject,
      semester: subject.semester,
      priority: req.body.priority || 'medium',
      uploadedBy: req.user.id,
    };

    if (req.file) {
      infoData.fileUrl = req.file.path;
      infoData.filePublicId = req.file.filename;
      infoData.fileType = req.file.mimetype;
      infoData.fileSize = req.file.size;
    }

    const information = await Information.create(infoData);

    const populatedInfo = await Information.findById(information._id)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name');

    // Send push notification to all users
    const uploader = await User.findById(req.user.id).select('name');
    notificationService.notifyNewContent('information', populatedInfo, uploader).catch(err => {
      console.error('Failed to send notification:', err);
    });

    res.status(201).json({
      success: true,
      data: populatedInfo,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update information
// @route   PUT /api/information/:id
// @access  Private (Owner only)
exports.updateInformation = async (req, res, next) => {
  try {
    let information = await Information.findById(req.params.id);

    if (!information) {
      return res.status(404).json({
        success: false,
        message: 'Information not found',
      });
    }

    if (information.uploadedBy.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this information',
      });
    }

    const { title, content, priority } = req.body;
    information = await Information.findByIdAndUpdate(
      req.params.id,
      { title, content, priority },
      { new: true, runValidators: true }
    )
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name');

    res.status(200).json({
      success: true,
      data: information,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete information
// @route   DELETE /api/information/:id
// @access  Private (Owner only)
exports.deleteInformation = async (req, res, next) => {
  try {
    const information = await Information.findById(req.params.id);

    if (!information) {
      return res.status(404).json({
        success: false,
        message: 'Information not found',
      });
    }

    if (information.uploadedBy.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this information',
      });
    }

    if (information.filePublicId) {
      await deleteFromR2(information.filePublicId);
    }

    await Information.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      data: {},
    });
  } catch (err) {
    next(err);
  }
};
