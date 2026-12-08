import express from 'express';
import cors from 'cors';
import { createProfileRouter } from './routes/profile.js';
import { createStudyRouter, type StudyRepository } from './routes/study.js';
import { createArcadeRouter, type ArcadeRepository } from './routes/arcade.js';
import { createMoviesRouter, type MovieRepository } from './routes/movies.js';
import { createKaraokeRouter, type KaraokeRepository } from './routes/karaoke.js';

export interface AppDependencies {
  clientOrigin?: string;
  studyRepo?: StudyRepository;
  arcadeRepo?: ArcadeRepository;
  movieRepo?: MovieRepository;
  karaokeRepo?: KaraokeRepository;
  checkHealth?: () => Promise<{ db: boolean; redis: boolean }>;
}

export function createExpressApp(deps: AppDependencies = {}) {
  const app = express();
  const origin = deps.clientOrigin ?? process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';

  app.use(cors({ origin, credentials: true }));
  app.use(express.json({ limit: '1mb' }));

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

  return app;
}
