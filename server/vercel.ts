/**
 * Vercel serverless entrypoint (source).
 *
 * `scripts/build-api.mjs` bundles this file into `api/index.js` as **CommonJS**,
 * which is the file Vercel actually runs (see vercel.json). Compiling it ourselves
 * avoids the "@vercel/node emitted an ES module into a CommonJS package" failure
 * ("Failed to load the ES module: /var/task/api/index.js") and keeps the local API
 * (`npm run dev:api`) and the deployed one on the same routes.
 *
 * Every /api/* request is rewritten here and delegated to the Express app.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './app';
import { logger } from './logger';
import { bootstrapStore } from './store';

const app = createApp();

type BootstrapState = { ok: true } | { ok: false; message: string };
let bootstrap: Promise<BootstrapState> | null = null;

/** Boots the store once per cold start; failures answer with JSON, never a crash. */
function ensureBootstrap(): Promise<BootstrapState> {
  if (!bootstrap) {
    bootstrap = bootstrapStore().then(
      (): BootstrapState => ({ ok: true }),
      (error: Error): BootstrapState => {
        logger.error('serverless bootstrap failed', { message: error.message });
        return { ok: false, message: error.message };
      },
    );
  }
  return bootstrap;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const state = await ensureBootstrap();

  if (!state.ok) {
    // A missing DATABASE_URL or unset staff seed passwords lands here. Answer with
    // JSON so the client shows its friendly message instead of a parse error.
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(
      JSON.stringify({
        error: {
          code: 'SERVER_NOT_READY',
          message: 'The SliceCraft kitchen is starting up. Please try again in a moment.',
        },
      }),
    );
    return;
  }

  return app(req, res);
}
