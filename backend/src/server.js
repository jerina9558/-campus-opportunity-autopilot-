const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/prisma');

async function start() {
  try {
    await prisma.$connect();
    console.log('[DB] Connected to MySQL via Prisma.');
  } catch (err) {
    console.error('[DB] Failed to connect to MySQL:', err.message);
    process.exit(1);
  }

  const server = app.listen(env.port, '0.0.0.0', () => {
    console.log(`[API] Campus Opportunity Autopilot listening on port ${env.port}`);
    console.log(
      `[AI] Extraction mode: ${
        env.llmApiKey ? `Configured LLM (${env.llmProvider})` : 'Deterministic Fallback (Demo Mode)'
      }`
    );
  });

  const shutdown = async () => {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
