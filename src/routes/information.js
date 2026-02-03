const express = require('express');
const {
  getInformation,
  getInformationById,
  createInformation,
  updateInformation,
  deleteInformation,
} = require('../controllers/informationController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');
const { uploadMiddleware } = require('../config/r2');

const router = express.Router();

router
  .route('/')
  .get(protect, getInformation)
  .post(protect, authorize('teacher'), uploadMiddleware('file'), createInformation);

router
  .route('/:id')
  .get(protect, getInformationById)
  .put(protect, authorize('teacher'), updateInformation)
  .delete(protect, authorize('teacher'), deleteInformation);

module.exports = router;
