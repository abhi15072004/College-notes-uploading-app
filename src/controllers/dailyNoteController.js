const DailyNote = require('../models/DailyNote');
const Subject = require('../models/Subject');
const User = require('../models/User');
const { deleteFromR2 } = require('../config/r2');
const notificationService = require('../services/notificationService');

// @desc    Get all daily notes
// @route   GET /api/daily-notes
// @access  Private
exports.getDailyNotes = async (req, res, next) => {
  try {
    let query = {};

    if (req.query.subject) {
      query.subject = req.query.subject;
    }

    if (req.query.semester) {
      query.semester = parseInt(req.query.semester);
    }

    const dailyNotes = await DailyNote.find(query)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name')
      .sort({ date: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: dailyNotes.length,
      data: dailyNotes,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Get single daily note
// @route   GET /api/daily-notes/:id
// @access  Private
exports.getDailyNote = async (req, res, next) => {
  try {
    const dailyNote = await DailyNote.findById(req.params.id)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name');

    if (!dailyNote) {
      return res.status(404).json({
        success: false,
        message: 'Daily note not found',
      });
    }

    res.status(200).json({
      success: true,
      data: dailyNote,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Create daily note
// @route   POST /api/daily-notes
// @access  Private (Teacher only)
exports.createDailyNote = async (req, res, next) => {
  try {
    const subject = await Subject.findById(req.body.subject);
    if (!subject) {
      return res.status(404).json({
        success: false,
        message: 'Subject not found',
      });
    }

    const noteData = {
      title: req.body.title,
      content: req.body.content,
      subject: req.body.subject,
      semester: subject.semester,
      date: req.body.date || Date.now(),
      uploadedBy: req.user.id,
    };

    if (req.file) {
      noteData.fileUrl = req.file.path;
      noteData.filePublicId = req.file.filename;
      noteData.fileType = req.file.mimetype;
      noteData.fileSize = req.file.size;
    }

    const dailyNote = await DailyNote.create(noteData);

    const populatedNote = await DailyNote.findById(dailyNote._id)
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name');

    // Send push notification to all users
    const uploader = await User.findById(req.user.id).select('name');
    notificationService.notifyNewContent('daily_note', populatedNote, uploader).catch(err => {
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

// @desc    Update daily note
// @route   PUT /api/daily-notes/:id
// @access  Private (Owner only)
exports.updateDailyNote = async (req, res, next) => {
  try {
    let dailyNote = await DailyNote.findById(req.params.id);

    if (!dailyNote) {
      return res.status(404).json({
        success: false,
        message: 'Daily note not found',
      });
    }

    if (dailyNote.uploadedBy.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this daily note',
      });
    }

    const { title, content, date } = req.body;
    dailyNote = await DailyNote.findByIdAndUpdate(
      req.params.id,
      { title, content, date },
      { new: true, runValidators: true }
    )
      .populate('subject', 'name code')
      .populate('uploadedBy', 'name');

    res.status(200).json({
      success: true,
      data: dailyNote,
    });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete daily note
// @route   DELETE /api/daily-notes/:id
// @access  Private (Owner only)
exports.deleteDailyNote = async (req, res, next) => {
  try {
    const dailyNote = await DailyNote.findById(req.params.id);

    if (!dailyNote) {
      return res.status(404).json({
        success: false,
        message: 'Daily note not found',
      });
    }

    if (dailyNote.uploadedBy.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this daily note',
      });
    }

    if (dailyNote.filePublicId) {
      await deleteFromR2(dailyNote.filePublicId);
    }

    await DailyNote.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      data: {},
    });
  } catch (err) {
    next(err);
  }
};
