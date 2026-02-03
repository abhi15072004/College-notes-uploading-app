const { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const config = require('./env');

// Configure R2 Client
const r2Client = new S3Client({
  region: 'auto',
  endpoint: config.r2.endpoint,
  credentials: {
    accessKeyId: config.r2.accessKeyId,
    secretAccessKey: config.r2.secretAccessKey,
  },
});

const BUCKET_NAME = config.r2.bucketName;
const PUBLIC_URL = config.r2.publicUrl;

// Helper to determine content type based on file extension
const getContentType = (filename) => {
  const ext = filename.toLowerCase().split('.').pop();
  const mimeTypes = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    gif: 'image/gif',
    webp: 'image/webp',
    txt: 'text/plain',
    zip: 'application/zip',
  };
  return mimeTypes[ext] || 'application/octet-stream';
};

// Helper to determine resource type based on file extension
const getResourceType = (filename) => {
  if (!filename) return 'auto';
  const ext = filename.toLowerCase().split('.').pop();
  const imageTypes = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'];
  const rawTypes = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'txt', 'zip'];

  if (imageTypes.includes(ext)) return 'image';
  if (rawTypes.includes(ext)) return 'raw';
  return 'auto';
};

// Helper to sanitize filename
const sanitizeFilename = (filename) => {
  const nameWithoutExt = filename.replace(/\.[^/.]+$/, '');
  return nameWithoutExt.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 50);
};

// Generate unique key for R2
const generateKey = (originalname) => {
  const ext = path.extname(originalname).toLowerCase();
  const sanitizedName = sanitizeFilename(originalname);
  const timestamp = Date.now();
  const randomStr = crypto.randomBytes(4).toString('hex');
  return `student-portal/${sanitizedName}_${timestamp}_${randomStr}${ext}`;
};

// Configure Multer for memory storage (we'll upload to R2 manually)
const storage = multer.memoryStorage();

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedFormats = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'jpg', 'jpeg', 'png'];
    const ext = file.originalname.toLowerCase().split('.').pop();
    if (allowedFormats.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file format. Allowed: pdf, doc, docx, ppt, pptx, jpg, jpeg, png'), false);
    }
  },
});

// Upload file to R2
const uploadToR2 = async (file) => {
  const key = generateKey(file.originalname);
  const contentType = getContentType(file.originalname);

  const command = new PutObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
    Body: file.buffer,
    ContentType: contentType,
  });

  await r2Client.send(command);

  const fileUrl = `${PUBLIC_URL}/${key}`;

  return {
    path: fileUrl,
    filename: key,
    originalname: file.originalname,
    mimetype: contentType,
    size: file.size,
  };
};

// Delete file from R2
const deleteFromR2 = async (key) => {
  const command = new DeleteObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  await r2Client.send(command);
};

// Get signed URL for private access (if needed)
const getSignedDownloadUrl = async (key, expiresIn = 3600) => {
  const command = new GetObjectCommand({
    Bucket: BUCKET_NAME,
    Key: key,
  });

  return await getSignedUrl(r2Client, command, { expiresIn });
};

// Middleware to handle R2 upload
const uploadMiddleware = (fieldName) => {
  return async (req, res, next) => {
    upload.single(fieldName)(req, res, async (err) => {
      if (err) {
        return res.status(400).json({
          success: false,
          message: err.message,
        });
      }

      if (req.file) {
        try {
          const uploadResult = await uploadToR2(req.file);
          req.file = {
            ...req.file,
            path: uploadResult.path,
            filename: uploadResult.filename,
          };
        } catch (uploadError) {
          return res.status(500).json({
            success: false,
            message: `File upload failed: ${uploadError.message}`,
          });
        }
      }

      next();
    });
  };
};

module.exports = {
  r2Client,
  upload,
  uploadToR2,
  deleteFromR2,
  getSignedDownloadUrl,
  getResourceType,
  getContentType,
  uploadMiddleware,
  BUCKET_NAME,
  PUBLIC_URL,
};
