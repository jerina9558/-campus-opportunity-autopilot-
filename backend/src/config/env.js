const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

function parseAllowedOrigins(raw) {
  const value = raw || 'http://localhost:5173';
  return value
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

const env = {
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  allowedOrigins: parseAllowedOrigins(process.env.FRONTEND_URL),
  allowVercelPreviews: process.env.ALLOW_VERCEL_PREVIEWS === 'true',
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-insecure-secret-change-in-env',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  llmProvider: (process.env.LLM_PROVIDER || 'openai').toLowerCase(),
  llmApiKey: (process.env.LLM_API_KEY || '').trim(),
  llmModel: (process.env.LLM_MODEL || 'gpt-4o-mini').trim(),
  llmBaseUrl: (process.env.LLM_BASE_URL || '').trim(),
  maxUploadSizeMb: parseInt(process.env.MAX_UPLOAD_SIZE_MB || '5', 10),
};

module.exports = env;
