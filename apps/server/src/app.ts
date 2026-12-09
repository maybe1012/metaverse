import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { createProfileRouter } from './routes/profile.js';
import { createStudyRouter, type StudyRepository } from './routes/study.js';
import { createArcadeRouter, type ArcadeRepository } from './routes/arcade.js';
import { createMoviesRouter, type MovieRepository } from './routes/movies.js';
import { createKaraokeRouter, type KaraokeRepository } from './routes/karaoke.js';

export interface AppDependencies {
  clientOrigin?: string;
  webDistDir?: string;
  studyRepo?: StudyRepository;
  arcadeRepo?: ArcadeRepository;
  movieRepo?: MovieRepository;
  karaokeRepo?: KaraokeRepository;
  checkHealth?: () => Promise<{ db: boolean; redis: boolean }>;
}

function resolveDefaultWebDistDir(): string | null {
  if (process.env.NODE_ENV === 'test' || process.env.SERVE_WEB_DIST === 'false') {
    return null;
  }
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(here, '../../web/dist'),
    resolve(process.cwd(), '../web/dist'),
    resolve(process.cwd(), 'apps/web/dist')
  ];
  for (const dir of candidates) {
    if (existsSync(resolve(dir, 'index.html'))) {
      return dir;
    }
  }
  return null;
}

export function createExpressApp(deps: AppDependencies = {}) {
  const app = express();
  const rawOrigin =
    deps.clientOrigin ?? process.env.CLIENT_ORIGIN ?? 'http://localhost:5173,http://localhost:3001';
  const allowedOrigins = rawOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use((req, res, next) => {
    cors({
      origin: (requestOrigin, callback) => {
        const forwardedHost = req.get('x-forwarded-host') ?? req.get('host') ?? '';
        const isSameHost =
          Boolean(requestOrigin) &&
          Boolean(forwardedHost) &&
          (requestOrigin === `https://${forwardedHost}` || requestOrigin === `http://${forwardedHost}`);

        if (
          !requestOrigin ||
          isSameHost ||
          allowedOrigins.includes('*') ||
          allowedOrigins.includes(requestOrigin)
        ) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true
    })(req, res, next);
  });
  app.use(express.json({ limit: '1mb' }));

  app.get('/ping.css', (_req, res) => {
    res.type('text/css').set('Cache-Control', 'no-store').send('/* MellowTown Live */');
  });

  app.get('/health', async (_req, res) => {
    const status = deps.checkHealth ? await deps.checkHealth() : { db: true, redis: false };
    res.json({
      ok: status.db,
      service: 'mellowtown-server',
      db: status.db,
      redis: status.redis,
      timestamp: new Date().toISOString()
    });
  });

  app.use(createProfileRouter());
  app.use(createStudyRouter(deps.studyRepo));
  app.use(createArcadeRouter(deps.arcadeRepo));
  app.use(createMoviesRouter(deps.movieRepo));
  app.use(createKaraokeRouter(deps.karaokeRepo));

  const webDistDir = deps.webDistDir ?? resolveDefaultWebDistDir();
  if (webDistDir && existsSync(resolve(webDistDir, 'index.html'))) {
    app.use(express.static(webDistDir));
    app.use((req, res, next) => {
      if (
        req.method !== 'GET' ||
        req.path.startsWith('/api') ||
        req.path === '/health' ||
        req.path.startsWith('/matchmake')
      ) {
        next();
        return;
      }
      res.sendFile(resolve(webDistDir, 'index.html'));
    });
  }

  return app;
}
