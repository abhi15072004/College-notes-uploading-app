const mongoose = require('mongoose');

const informationSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please add a title'],
      trim: true,
      maxlength: [200, 'Title cannot be more than 200 characters'],
    },
    content: {
      type: String,
      maxlength: [5000, 'Content cannot be more than 5000 characters'],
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
    },
    filePublicId: {
      type: String,
    },
    fileType: {
      type: String,
    },
    fileSize: {
      type: Number,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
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

informationSchema.index({ subject: 1, createdAt: -1 });

module.exports = mongoose.model('Information', informationSchema);
