import express from 'express';
import path from 'node:path';
import { getDb } from './server/db.ts';
import { publicAndAuthRouter } from './server/routes/publicAndAuth.ts';
import { coreAdminRouter } from './server/routes/coreAdmin.ts';
import { operationsRouter } from './server/routes/operations.ts';
import { eventsAndToolsRouter } from './server/routes/eventsAndTools.ts';

export async function createApp(options: { mountVite?: boolean } = {}) {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '5mb' }));

  // Initialize DB lazily-safe (runs migrations & initial bootstrap once)
  getDb();

  app.use('/api', publicAndAuthRouter);
  app.use('/api', coreAdminRouter);
  app.use('/api', operationsRouter);
  app.use('/api', eventsAndToolsRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint không tồn tại.' });
  });

  if (options.mountVite !== false && process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  return app;
}

const isMain =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  path.resolve(process.argv[1]).endsWith('server.ts');

if (isMain) {
  const port = Number(process.env.PORT) || 3000;
  createApp({ mountVite: process.env.NODE_ENV !== 'production' })
    .then((app) => {
      app.listen(port, '0.0.0.0', () => {
        console.log(`Hau Giang Lien Doi server listening on http://0.0.0.0:${port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}
