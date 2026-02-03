const Note = require('../models/Note');
const Subject = require('../models/Subject');
const User = require('../models/User');
const { deleteFromR2 } = require('../config/r2');
const notificationService = require('../services/notificationService');
const https = require('https');
const http = require('http');

// @desc    Get all notes
// @route   GET /api/notes
// @access  Private
exports.getNotes = async (req, res, next) => {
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

    const notes = await Note.find(query)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: notes.length,
      data: notes,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single note
// @route   GET /api/notes/:id
// @access  Private
exports.getNote = async (req, res, next) => {
  try {
    const note = await Note.findById(req.params.id)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name');

    if (!note) {
      return res.status(404).json({
        success: false,
        message: 'Note not found',
      });
    }

    res.status(200).json({
      success: true,
      data: note,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create note
// @route   POST /api/notes
// @access  Private (Teacher only)
exports.createNote = async (req, res, next) => {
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

    const note = await Note.create({
      title: req.body.title,
      description: req.body.description,
      subject: req.body.subject,
      semester: subject.semester,
      fileUrl: req.file.path,
      filePublicId: req.file.filename,
      fileType: req.file.mimetype,
      originalFilename: req.file.originalname,
      fileSize: req.file.size,
      uploadedBy: req.user.id,
    });

    const populatedNote = await Note.findById(note._id)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name');

    // Send push notification to all users
    const uploader = await User.findById(req.user.id).select('name');
    notificationService.notifyNewContent('note', populatedNote, uploader).catch(err => {
      console.error('Failed to send notification:', err);
    });

    res.status(201).json({
      success: true,
      data: populatedNote,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Update note
// @route   PUT /api/notes/:id
// @access  Private (Owner only)
exports.updateNote = async (req, res, next) => {
  try {
    let note = await Note.findById(req.params.id);

    if (!note) {
      return res.status(404).json({
        success: false,
        message: 'Note not found',
      });
    }

    // Check ownership
    if (note.uploadedBy.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this note',
      });
    }

    // Only allow updating title and description
    const { title, description } = req.body;
    note = await Note.findByIdAndUpdate(
      req.params.id,
      { title, description },
      { new: true, runValidators: true }
    )
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name');

    res.status(200).json({
      success: true,
      data: note,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete note
// @route   DELETE /api/notes/:id
// @access  Private (Owner only)
exports.deleteNote = async (req, res, next) => {
  try {
    const note = await Note.findById(req.params.id);

    if (!note) {
      return res.status(404).json({
        success: false,
        message: 'Note not found',
      });
    }

    // Check ownership
    if (note.uploadedBy.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this note',
      });
    }

    // Delete file from R2
    await deleteFromR2(note.filePublicId);

    await Note.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      data: {},
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get notes by user
// @route   GET /api/notes/my-uploads
// @access  Private
exports.getMyNotes = async (req, res, next) => {
  try {
    const notes = await Note.find({ uploadedBy: req.user.id })
      .populate('subject', 'name code')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: notes.length,
      data: notes,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Download note file with correct headers
// @route   GET /api/notes/:id/download
// @access  Private
exports.downloadNote = async (req, res, next) => {
  try {
    const note = await Note.findById(req.params.id);

    if (!note) {
      return res.status(404).json({
        success: false,
        message: 'Note not found',
      });
    }

    const filename = note.originalFilename || `${note.title}.pdf`;
    const contentType = note.fileType || 'application/octet-stream';

    // Set headers for file download
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    // Fetch and stream file from R2
    const protocol = note.fileUrl.startsWith('https') ? https : http;
    protocol.get(note.fileUrl, (fileResponse) => {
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
