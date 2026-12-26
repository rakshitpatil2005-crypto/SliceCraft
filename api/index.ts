/**
 * Vercel serverless entrypoint.
 * Every /api/* request is rewritten here (see vercel.json) and delegated to the
 * Express app, so the same routes run locally (`npm run dev:api`) and on Vercel.
 */
import { createApp } from '../server/app';
import { logger } from '../server/logger';
import { bootstrapStore } from '../server/store';

const app = createApp();

let bootstrap: Promise<unknown> | null = null;

export default async function handler(req: any, res: any) {
  if (!bootstrap) {
    bootstrap = bootstrapStore().catch((error: Error) => {
      logger.error('serverless bootstrap failed', { message: error.message });
    });
  }
  await bootstrap;
  return app(req, res);
}
