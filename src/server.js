import { app } from './app.js';
import { closePool } from './config/db.js';
import { config } from './config/env.js';

const server = app.listen(config.port, () => {
  console.log(
    `CivicPulse listening on http://localhost:${config.port} (${config.city.name}, ${config.nodeEnv})`
  );
});

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}. Closing HTTP server and PostgreSQL pool...`);

  server.close(async () => {
    try {
      await closePool();
      console.log('Shutdown complete.');
      process.exit(0);
    } catch (err) {
      console.error('Error closing PostgreSQL pool:', err);
      process.exit(1);
    }
  });

  setTimeout(() => {
    console.error('Forced shutdown after timeout.');
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
