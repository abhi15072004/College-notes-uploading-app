const mongoose = require('mongoose');

const subjectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please add a subject name'],
      trim: true,
      maxlength: [100, 'Name cannot be more than 100 characters'],
    },
    code: {
      type: String,
      required: [true, 'Please add a subject code'],
      trim: true,
      uppercase: true,
      maxlength: [20, 'Code cannot be more than 20 characters'],
    },
    semester: {
      type: Number,
      required: [true, 'Please add a semester'],
      min: [1, 'Semester must be between 1 and 8'],
      max: [8, 'Semester must be between 1 and 8'],
    },
    description: {
      type: String,
      maxlength: [500, 'Description cannot be more than 500 characters'],
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Create compound index for unique subject per semester
subjectSchema.index({ code: 1, semester: 1 }, { unique: true });

// Virtual for notes count
subjectSchema.virtual('notes', {
  ref: 'Note',
  localField: '_id',
  foreignField: 'subject',
  justOne: false,
});

// Virtual for question papers count
subjectSchema.virtual('questionPapers', {
  ref: 'QuestionPaper',
  localField: '_id',
  foreignField: 'subject',
  justOne: false,
});

module.exports = mongoose.model('Subject', subjectSchema);
