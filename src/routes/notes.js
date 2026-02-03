const express = require('express');
const {
  getNotes,
  getNote,
  createNote,
  updateNote,
  deleteNote,
  getMyNotes,
  downloadNote,
} = require('../controllers/noteController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');
const { uploadMiddleware } = require('../config/r2');

const router = express.Router();

router.get('/my-uploads', protect, getMyNotes);

router
  .route('/')
  .get(protect, getNotes)
  .post(protect, authorize('teacher'), uploadMiddleware('file'), createNote);

router
  .route('/:id')
  .get(protect, getNote)
  .put(protect, authorize('teacher'), updateNote)
  .delete(protect, authorize('teacher'), deleteNote);

router.get('/:id/download', protect, downloadNote);

module.exports = router;
