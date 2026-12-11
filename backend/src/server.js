import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { env } from './config/env.js';
import { closeRedis, initRedis } from './config/redis.js';

let server;

async function start() {
  await connectDB();
  initRedis();

  const app = createApp();
  server = app.listen(env.port, () => {
    console.log(`[Server] SplitLedger API running on http://localhost:${env.port}`);
  });
}

async function shutdown(signal) {
  console.log(`[Server] Received ${signal}, shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await Promise.all([closeRedis(), disconnectDB()]);
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
