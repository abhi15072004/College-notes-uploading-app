const mongoose = require('mongoose');

const questionPaperSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please add a title'],
      trim: true,
      maxlength: [200, 'Title cannot be more than 200 characters'],
    },
    subject: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subject',
      required: [true, 'Please add a subject'],
    },
    semester: {
      type: Number,
      required: [true, 'Please add a semester'],
      min: 1,
      max: 8,
    },
    year: {
      type: Number,
      required: [true, 'Please add a year'],
      min: [2000, 'Year must be 2000 or later'],
      max: [new Date().getFullYear(), 'Year cannot be in the future'],
    },
    examType: {
      type: String,
      required: [true, 'Please add an exam type'],
      enum: ['midterm', 'final', 'quiz'],
    },
    fileUrl: {
      type: String,
      required: [true, 'Please add a file URL'],
    },
    filePublicId: {
      type: String,
      required: [true, 'Please add a file public ID'],
    },
    fileType: {
      type: String,
      required: [true, 'Please add a file type'],
    },
    originalFilename: {
      type: String,
      required: [true, 'Please add original filename'],
    },
    fileSize: {
      type: Number,
      required: [true, 'Please add a file size'],
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Please add an uploader'],
    },
  },
  {
    timestamps: true,
  }
);

// Index for efficient querying
questionPaperSchema.index({ subject: 1, semester: 1, year: 1 });
questionPaperSchema.index({ title: 'text' });

module.exports = mongoose.model('QuestionPaper', questionPaperSchema);
