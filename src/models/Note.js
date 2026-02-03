const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please add a title'],
      trim: true,
      maxlength: [200, 'Title cannot be more than 200 characters'],
    },
    description: {
      type: String,
      maxlength: [1000, 'Description cannot be more than 1000 characters'],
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
noteSchema.index({ subject: 1, semester: 1 });
noteSchema.index({ title: 'text', description: 'text' });

module.exports = mongoose.model('Note', noteSchema);
