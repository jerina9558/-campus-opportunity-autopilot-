const fs = require('fs/promises');
const pdfParse = require('pdf-parse');
const { sanitizeUntrustedText } = require('../utils/sanitize');

/**
 * Validate PDF magic bytes (%PDF-) and extract sanitized text from a Buffer or file path.
 */
async function extractTextFromPdf(input) {
  let buffer;
  if (Buffer.isBuffer(input)) {
    buffer = input;
  } else if (typeof input === 'string') {
    try {
      buffer = await fs.readFile(input);
    } catch {
      const error = new Error('Unable to read uploaded PDF file from storage.');
      error.statusCode = 400;
      throw error;
    }
  } else {
    const error = new Error('Invalid PDF input source.');
    error.statusCode = 400;
    throw error;
  }

  if (!buffer || buffer.length < 5) {
    const error = new Error('Uploaded file is empty or too small to be a valid PDF.');
    error.statusCode = 400;
    throw error;
  }

  const header = buffer.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    const error = new Error('Invalid PDF file signature. The file does not appear to be a real PDF.');
    error.statusCode = 400;
    throw error;
  }

  try {
    const parsed = await pdfParse(buffer);
    const cleaned = sanitizeUntrustedText(parsed.text || '');

    if (!cleaned || cleaned.length < 20) {
      const error = new Error(
        'PDF text extraction yielded insufficient readable text. Ensure the PDF is text-based (not a scanned image).'
      );
      error.statusCode = 422;
      throw error;
    }

    return {
      text: cleaned,
      numPages: parsed.numpages || 1,
      charCount: cleaned.length,
    };
  } catch (err) {
    if (err.statusCode) throw err;
    const error = new Error('Failed to parse PDF document. The file may be corrupted or password-protected.');
    error.statusCode = 422;
    throw error;
  }
}

module.exports = { extractTextFromPdf };
