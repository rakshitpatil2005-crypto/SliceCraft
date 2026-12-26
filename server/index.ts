import { createApp } from './app';
import { env } from './env';
import { logger } from './logger';
import { bootstrapStore } from './store';

const app = createApp();

const server = app.listen(env.port, '0.0.0.0', () => {
  logger.info('SliceCraft API listening', { port: env.port, env: env.nodeEnv });
});

bootstrapStore()
  .then((store) => {
    logger.info('store ready', { kind: store.kind, payments: env.paymentsMode });
  })
  .catch((error: Error) => {
    logger.error('store bootstrap failed', { message: error.message });
  });

const shutdown = (signal: string) => {
  logger.info('shutting down', { signal });
  server.close(() => process.exit(0));
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
