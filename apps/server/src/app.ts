import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express from 'express';
import cors from 'cors';
import { createAuthRouter, prismaAuthRepo, type AuthRepository } from './routes/auth.js';
import { createProfileRouter } from './routes/profile.js';
import { createStudyRouter, type StudyRepository } from './routes/study.js';
import { createArcadeRouter, type ArcadeRepository } from './routes/arcade.js';
import { createMoviesRouter, type MovieRepository } from './routes/movies.js';
import { createKaraokeRouter, type KaraokeRepository } from './routes/karaoke.js';
import { createSessionGuard } from './services/sessionAuth.js';

export interface AppDependencies {
  clientOrigin?: string;
  webDistDir?: string;
  authRepo?: AuthRepository;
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
  app.use(compression());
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

  const authRepo = deps.authRepo ?? prismaAuthRepo;

  // Personal data is only served to the owner of a valid device session.
  // Public on purpose: /api/auth/*, GET /api/profile/:id, movie search, arcade leaderboard.
  const requireSession = createSessionGuard(authRepo);
  app.use(
    [
      '/api/study',
      '/api/karaoke',
      '/api/movies/preferences',
      '/api/movies/recommendations',
      '/api/arcade/scores'
    ],
    requireSession
  );
  app.post('/api/profile', requireSession);

  app.use(createAuthRouter(authRepo));
  app.use(createProfileRouter());
  app.use(createStudyRouter(deps.studyRepo));
  app.use(createArcadeRouter(deps.arcadeRepo));
  app.use(createMoviesRouter(deps.movieRepo));
  app.use(createKaraokeRouter(deps.karaokeRepo));

  const webDistDir = deps.webDistDir ?? resolveDefaultWebDistDir();
  if (webDistDir && existsSync(resolve(webDistDir, 'index.html'))) {
    app.use(
      express.static(webDistDir, {
        setHeaders: (res, filePath) => {
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.endsWith('/index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (
            normalized.includes('/assets/') &&
            /[-.][a-zA-Z0-9_-]{8,}\.(js|css)$/.test(normalized)
          ) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (normalized.includes('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=604800');
          }
        }
      })
    );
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
