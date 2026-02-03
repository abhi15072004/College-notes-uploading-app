const { uploadToR2, deleteFromR2, getResourceType } = require('../config/r2');

// Upload file to R2
const uploadFile = async (filePath, folder = 'student-portal', filename = null) => {
  // This function is kept for backwards compatibility
  // but the main upload flow now uses the uploadMiddleware in r2.js
  throw new Error('Direct file upload not supported. Use uploadMiddleware instead.');
};

// Delete file from R2
const deleteFile = async (fileKey) => {
  try {
    await deleteFromR2(fileKey);
    return { result: 'ok' };
  } catch (error) {
    throw new Error(`File deletion failed: ${error.message}`);
  }
};

module.exports = { uploadFile, deleteFile, getResourceType };
