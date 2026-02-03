const express = require('express');
const {
  getDailyNotes,
  getDailyNote,
  createDailyNote,
  updateDailyNote,
  deleteDailyNote,
} = require('../controllers/dailyNoteController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');
const { uploadMiddleware } = require('../config/r2');

const router = express.Router();

router
  .route('/')
  .get(protect, getDailyNotes)
  .post(protect, authorize('teacher'), uploadMiddleware('file'), createDailyNote);

router
  .route('/:id')
  .get(protect, getDailyNote)
  .put(protect, authorize('teacher'), updateDailyNote)
  .delete(protect, authorize('teacher'), deleteDailyNote);

module.exports = router;
