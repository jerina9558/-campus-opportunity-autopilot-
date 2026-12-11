/**
 * Security & sanitization utilities.
 * Ensures uploaded PDF text is treated strictly as untrusted data and logs never leak secrets.
 */

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

/**
 * Strip dangerous control characters and normalize excessive whitespace from untrusted PDF text.
 */
function sanitizeUntrustedText(rawText, maxLength = 25000) {
  if (!rawText || typeof rawText !== 'string') return '';
  return rawText
    .replace(CONTROL_CHARS_REGEX, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
    .slice(0, maxLength);
}

/**
 * Redact anything that looks like a secret/token before storing in agent_action_logs.
 */
function redactSensitiveSummary(text, maxLength = 800) {
  if (!text) return '';
  const str = typeof text === 'string' ? text : JSON.stringify(text);
  return str
    .replace(/(Bearer\s+)[A-Za-z0-9\-._~+/]+=*/gi, '$1[REDACTED]')
    .replace(/(sk-|AIza)[A-Za-z0-9\-_]{10,}/g, '[REDACTED_KEY]')
    .replace(/"?(password|passwordHash|apiKey|token|secret)"?\s*:\s*"[^"]*"/gi, '"$1":"[REDACTED]"')
    .slice(0, maxLength);
}

/**
 * Build a deterministic deduplication key for an opportunity per student.
 */
function buildOpportunityDedupeKey(companyName, jobTitle, deadlineText) {
  const norm = (val) =>
    String(val || 'not-specified')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  return `${norm(companyName)}__${norm(jobTitle)}__${norm(deadlineText)}`.slice(0, 240);
}

/**
 * Normalize string arrays (e.g. skills, departments, preferred roles).
 */
function normalizeStringArray(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item).trim())
      .filter((item) => item.length > 0 && item.toLowerCase() !== 'not specified');
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed.toLowerCase() === 'not specified') return [];
    return trimmed
      .split(/[,;\n]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

module.exports = {
  sanitizeUntrustedText,
  redactSensitiveSummary,
  buildOpportunityDedupeKey,
  normalizeStringArray,
};
