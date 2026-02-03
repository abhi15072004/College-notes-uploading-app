const express = require('express');
const {
  getPapers,
  getPaper,
  createPaper,
  updatePaper,
  deletePaper,
  getMyPapers,
  downloadPaper,
} = require('../controllers/paperController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');
const { uploadMiddleware } = require('../config/r2');

const router = express.Router();

router.get('/my-uploads', protect, getMyPapers);

router
  .route('/')
  .get(protect, getPapers)
  .post(protect, authorize('teacher'), uploadMiddleware('file'), createPaper);

router
  .route('/:id')
  .get(protect, getPaper)
  .put(protect, authorize('teacher'), updatePaper)
  .delete(protect, authorize('teacher'), deletePaper);

router.get('/:id/download', protect, downloadPaper);

module.exports = router;
