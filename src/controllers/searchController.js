const Note = require('../models/Note');
const QuestionPaper = require('../models/QuestionPaper');

// @desc    Search notes and question papers
// @route   GET /api/search
// @access  Private
exports.search = async (req, res, next) => {
  try {
    const { q, type, semester } = req.query;

    if (!q) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a search query',
      });
    }

    const searchRegex = new RegExp(q, 'i');
    let filter = {
      $or: [{ title: searchRegex }, { description: searchRegex }],
    };

    // Filter by semester if provided
    if (semester) {
      filter.semester = parseInt(semester);
    }

    let notes = [];
    let papers = [];

    // Search based on type or both
    if (!type || type === 'notes') {
      notes = await Note.find(filter)
        .populate('subject', 'name code')
        .populate('uploadedBy', 'name')
        .sort({ createdAt: -1 })
        .limit(50);
    }

    if (!type || type === 'papers') {
      // For papers, also search by year
      const paperFilter = {
        $or: [{ title: searchRegex }],
      };

      if (semester) {
        paperFilter.semester = parseInt(semester);
      }

      papers = await QuestionPaper.find(paperFilter)
        .populate('subject', 'name code')
        .populate('uploadedBy', 'name')
        .sort({ year: -1, createdAt: -1 })
        .limit(50);
    }

    // Format results
    const results = [
      ...notes.map((note) => ({
        id: note._id,
        type: 'note',
        title: note.title,
        description: note.description,
        subject: note.subject,
        semester: note.semester,
        fileUrl: note.fileUrl,
        uploadedBy: note.uploadedBy,
        createdAt: note.createdAt,
      })),
      ...papers.map((paper) => ({
        id: paper._id,
        type: 'paper',
        title: paper.title,
        year: paper.year,
        examType: paper.examType,
        subject: paper.subject,
        semester: paper.semester,
        fileUrl: paper.fileUrl,
        uploadedBy: paper.uploadedBy,
        createdAt: paper.createdAt,
      })),
    ];

    // Sort combined results by createdAt
    results.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    res.status(200).json({
      success: true,
      count: results.length,
      data: results,
    });
  } catch (err) {
    next(err);
  }
};
