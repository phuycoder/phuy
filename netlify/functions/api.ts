// Netlify Functions reference adapter for external Netlify deployment.
// Install `serverless-http` when deploying to Netlify Functions.
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../../server.ts';

let appPromise: ReturnType<typeof createApp> | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!appPromise) {
    appPromise = createApp({ mountVite: false });
  }
  const app = await appPromise;
  app(req, res);
}
