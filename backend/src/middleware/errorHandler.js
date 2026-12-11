const multer = require('multer');

/**
 * Centralized API error handler. Never leaks raw stack traces to clients.
 */
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'Uploaded PDF exceeds the maximum allowed size limit (5MB).' });
    }
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }

  if (err.message && err.message.includes('Only PDF files')) {
    return res.status(400).json({ error: err.message });
  }

  if (err.name === 'ZodError') {
    const details = err.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ');
    return res.status(400).json({ error: `Validation failed: ${details}` });
  }

  const statusCode = err.statusCode || 500;
  const message =
    statusCode >= 500
      ? err.publicMessage || 'An unexpected internal server error occurred.'
      : err.message;

  if (statusCode >= 500) {
    console.error('[API Error]', err.message);
  }

  return res.status(statusCode).json({ error: message });
}

module.exports = { errorHandler };
