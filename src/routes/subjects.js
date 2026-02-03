const express = require('express');
const {
  getSubjects,
  getSubject,
  createSubject,
  updateSubject,
  deleteSubject,
} = require('../controllers/subjectController');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/roleCheck');

const router = express.Router();

router
  .route('/')
  .get(protect, getSubjects)
  .post(protect, authorize('teacher'), createSubject);

router
  .route('/:id')
  .get(protect, getSubject)
  .put(protect, authorize('teacher'), updateSubject)
  .delete(protect, authorize('teacher'), deleteSubject);

module.exports = router;
