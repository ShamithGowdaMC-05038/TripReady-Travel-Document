import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { connectDB } from './server/config/db';
import apiRoutes from './server/routes/api';
import { errorHandler } from './server/middleware/errorHandler';
import { ensureDemoSeedData } from './server/seed';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer(): Promise<void> {
  await connectDB();

  // Seed clearly labeled demonstration data in development/preview if empty
  if (!isProduction || process.env.ENABLE_DEMO_SEED === 'true') {
    await ensureDemoSeedData();
  }

  const app = express();
  app.set('trust proxy', 1);

  // Security headers (frameguard disabled so embedded preview frames render properly)
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  // Scoped CORS policy (never wildcard * with credentials)
  const allowedOrigins = new Set<string>(
    [
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      process.env.APP_URL,
      process.env.CLIENT_URL,
    ].filter((v): v is string => Boolean(v))
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.has(origin) || origin.endsWith('.run.app')) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    })
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ success: true, service: 'TripReady API', timestamp: new Date().toISOString() });
  });

  // Mount MERN REST API routes
  app.use('/api', apiRoutes);

  // Handle unknown API routes as 404 JSON
  app.use('/api', (_req, res) => {
    res.status(404).json({
      success: false,
      message: 'Requested API endpoint was not found.',
    });
  });

  // Centralized API error handler
  app.use(errorHandler);

  // Serve Vite frontend in dev or built dist/ in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Application build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[TripReady] Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[TripReady] Fatal startup error:', err);
  process.exit(1);
});
