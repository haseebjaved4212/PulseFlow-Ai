import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApiRouter } from './server/routes/api';
import { schedulerStore } from './server/jobs/schedulerStore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(__dirname, 'dist');
const DIST_INDEX = path.join(DIST_DIR, 'index.html');
const IS_PROD = process.env.NODE_ENV === 'production';
const USE_PROD_STATIC = IS_PROD && fs.existsSync(DIST_INDEX);

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Mount REST API
  app.use('/api', createApiRouter());

  // Local development scheduler worker loop (in Cloud Run production, trigger POST /api/scheduler/tick via Cloud Scheduler)
  let workerInterval: NodeJS.Timeout | undefined;
  if (!IS_PROD) {
    workerInterval = setInterval(() => {
      schedulerStore.processDueJobs(Date.now()).catch((err) => {
        console.error('[Dev Scheduler Worker]', err instanceof Error ? err.message : String(err));
      });
    }, 30_000);
  }

  if (USE_PROD_STATIC) {
    app.use(express.static(DIST_DIR));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(DIST_INDEX);
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `PulseFlow AI server listening on http://localhost:${PORT} (${USE_PROD_STATIC ? 'production' : 'development'})`
    );
  });

  const shutdown = () => {
    if (workerInterval) clearInterval(workerInterval);
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start PulseFlow AI server:', err);
  process.exit(1);
});
