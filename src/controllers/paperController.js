const QuestionPaper = require('../models/QuestionPaper');
const Subject = require('../models/Subject');
const User = require('../models/User');
const { deleteFromR2 } = require('../config/r2');
const notificationService = require('../services/notificationService');
const https = require('https');
const http = require('http');

// @desc    Get all question papers
// @route   GET /api/papers
// @access  Private
exports.getPapers = async (req, res, next) => {
  try {
    let query = {};

    // Filter by subject
    if (req.query.subject) {
      query.subject = req.query.subject;
    }

    // Filter by semester
    if (req.query.semester) {
      query.semester = parseInt(req.query.semester);
    }

    // Filter by year
    if (req.query.year) {
      query.year = parseInt(req.query.year);
    }

    // Filter by exam type
    if (req.query.examType) {
      query.examType = req.query.examType;
    }

    const papers = await QuestionPaper.find(query)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name')
      .sort({ year: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: papers.length,
      data: papers,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single question paper
// @route   GET /api/papers/:id
// @access  Private
exports.getPaper = async (req, res, next) => {
  try {
    const paper = await QuestionPaper.findById(req.params.id)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name');

    if (!paper) {
      return res.status(404).json({
        success: false,
        message: 'Question paper not found',
      });
    }

    res.status(200).json({
      success: true,
      data: paper,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create question paper
// @route   POST /api/papers
// @access  Private (Teacher only)
exports.createPaper = async (req, res, next) => {
  try {
    // Check if subject exists
    const subject = await Subject.findById(req.body.subject);
    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found',
      });
    }

    // Check if file was uploaded
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please upload a file',
      });
    }

    const paper = await QuestionPaper.create({
      title: req.body.title,
      subject: req.body.subject,
      semester: subject.semester,
      year: req.body.year,
      examType: req.body.examType,
      fileUrl: req.file.path,
      filePublicId: req.file.filename,
      fileType: req.file.mimetype,
      originalFilename: req.file.originalname,
      fileSize: req.file.size,
      uploadedBy: req.user.id,
    });

    const populatedPaper = await QuestionPaper.findById(paper._id)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name');

    // Send push notification to all users
    const uploader = await User.findById(req.user.id).select('name');
    notificationService.notifyNewContent('paper', populatedPaper, uploader).catch(err => {
      console.error('Failed to send notification:', err);
    });

    res.status(201).json({
      success: true,
      data: populatedPaper,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update question paper
// @route   PUT /api/papers/:id
// @access  Private (Owner only)
exports.updatePaper = async (req, res, next) => {
  try {
    let paper = await QuestionPaper.findById(req.params.id);

    if (!paper) {
      return res.status(404).json({
        success: false,
        message: 'Question paper not found',
      });
    }

    // Check ownership
    if (paper.uploadedBy.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this paper',
      });
    }

    // Only allow updating title, year, and examType
    const { title, year, examType } = req.body;
    paper = await QuestionPaper.findByIdAndUpdate(
      req.params.id,
      { title, year, examType },
      { new: true, runValidators: true }
    )
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name');

    res.status(200).json({
      success: true,
      data: paper,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete question paper
// @route   DELETE /api/papers/:id
// @access  Private (Owner only)
exports.deletePaper = async (req, res, next) => {
  try {
    const paper = await QuestionPaper.findById(req.params.id);

    if (!paper) {
      return res.status(404).json({
        success: false,
        message: 'Question paper not found',
      });
    }

    // Check ownership
    if (paper.uploadedBy.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this paper',
      });
    }

    // Delete file from R2
    await deleteFromR2(paper.filePublicId);

    await QuestionPaper.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      data: {},
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get papers by user
// @route   GET /api/papers/my-uploads
// @access  Private
exports.getMyPapers = async (req, res, next) => {
  try {
    const papers = await QuestionPaper.find({ uploadedBy: req.user.id })
      .populate('subject', 'name code')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: papers.length,
      data: papers,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Download paper file with correct headers
// @route   GET /api/papers/:id/download
// @access  Private
exports.downloadPaper = async (req, res, next) => {
  try {
    const paper = await QuestionPaper.findById(req.params.id);

    if (!paper) {
      return res.status(404).json({
        success: false,
        message: 'Question paper not found',
      });
    }

    const filename = paper.originalFilename || `${paper.title}.pdf`;
    const contentType = paper.fileType || 'application/octet-stream';

    // Set headers for file download
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    // Fetch and stream file from R2
    const protocol = paper.fileUrl.startsWith('https') ? https : http;
    protocol.get(paper.fileUrl, (fileResponse) => {
      if (fileResponse.statusCode !== 200) {
        return res.status(500).json({
          success: false,
          message: 'Failed to fetch file from storage',
        });
      }
      fileResponse.pipe(res);
    }).on('error', (err) => {
      next(err);
    });
  } catch (err) {
    next(err);
  }
};
