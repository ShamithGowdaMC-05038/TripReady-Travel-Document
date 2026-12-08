import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { connectDB } from './server/config/db.ts';
import apiRoutes from './server/routes/api.ts';
import { errorHandler } from './server/middleware/errorHandler.ts';
import { ensureDemoSeedData } from './server/seed.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

let dbInitPromise: Promise<void> | null = null;
let dbState: 'connecting' | 'ready' | 'error' = 'connecting';
let dbLastError: string | null = null;

function ensureDbReady(): Promise<void> {
  if (!dbInitPromise) {
    dbState = 'connecting';
    dbLastError = null;
    dbInitPromise = (async () => {
      const { embedded } = await connectDB();
      // Seed clearly labeled demonstration data when running in dev, on embedded preview DB, or when explicitly enabled
      if (!isProduction || embedded || process.env.ENABLE_DEMO_SEED === 'true') {
        await ensureDemoSeedData();
      }
      dbState = 'ready';
    })().catch((err) => {
      dbState = 'error';
      dbLastError = err instanceof Error ? err.message : String(err);
      dbInitPromise = null;
      console.error('[TripReady] Database initialization failed:', err);
      throw err;
    });
  }
  return dbInitPromise;
}

async function startServer(): Promise<void> {
  // Kick off DB connection immediately in the background so Cloud Run startup probes never time out
  void ensureDbReady().catch(() => {
    // Logged inside ensureDbReady; subsequent API requests will retry cleanly
  });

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

  // Health endpoint responds immediately for Cloud Run liveness/startup checks
  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'TripReady API',
      database: dbState,
      timestamp: new Date().toISOString(),
    });
  });

  // Ensure MongoDB connection is ready before handling API routes
  app.use('/api', async (_req, res, next) => {
    try {
      await ensureDbReady();
      next();
    } catch {
      res.status(503).json({
        success: false,
        message: dbLastError
          ? `Database is temporarily unavailable: ${dbLastError}`
          : 'Database is still initializing. Please retry in a moment.',
      });
    }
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
