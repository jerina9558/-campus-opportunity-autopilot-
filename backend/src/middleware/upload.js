const multer = require('multer');
const path = require('path');
const env = require('../config/env');

const UPLOAD_DIR = path.resolve(__dirname, '../../uploads');

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  const mime = (file.mimetype || '').toLowerCase();
  if (ext !== '.pdf' || (mime !== 'application/pdf' && mime !== 'application/x-pdf')) {
    return cb(new Error('Invalid file type. Only PDF files (.pdf) are allowed.'), false);
  }
  cb(null, true);
};

// Memory storage avoids ephemeral filesystem dependency in cloud PaaS deployments (e.g. Render)
const uploadPdfMiddleware = multer({
  storage: multer.memoryStorage(),
  fileFilter,
  limits: {
    fileSize: env.maxUploadSizeMb * 1024 * 1024,
    files: 1,
  },
});

module.exports = { uploadPdfMiddleware, UPLOAD_DIR };
