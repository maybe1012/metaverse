import { Router } from 'express';
import { ensureUserProfile, prisma } from '../db.js';
import { resolveRequestUserId } from '../services/sessionAuth.js';
import {
  recommendMovies,
  searchMoviesCatalog,
  type MoviePreferenceRecord
} from '../services/movieRecommender.js';

export interface MovieRepository {
  listPreferences(userId: string): Promise<MoviePreferenceRecord[]>;
  upsertPreference(input: {
    userId: string;
    nickname?: string;
    tmdbId: number;
    title: string;
    posterPath: string;
    genresJson: string;
    status: 'WISH' | 'WATCHED';
    rating: number | null;
    note: string;
  }): Promise<MoviePreferenceRecord>;
}

const prismaMovieRepo: MovieRepository = {
  async listPreferences(userId) {
    return prisma.moviePreference.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' }
    });
  },
  async upsertPreference(input) {
    await ensureUserProfile({ userId: input.userId, nickname: input.nickname });
    return prisma.moviePreference.upsert({
      where: {
        userId_tmdbId: { userId: input.userId, tmdbId: input.tmdbId }
      },
      create: {
        userId: input.userId,
        tmdbId: input.tmdbId,
        title: input.title,
        posterPath: input.posterPath,
        genresJson: input.genresJson,
        status: input.status,
        rating: input.rating,
        note: input.note
      },
      update: {
        title: input.title,
        posterPath: input.posterPath,
        genresJson: input.genresJson,
        status: input.status,
        rating: input.rating,
        note: input.note
      }
    });
  }
};

export function createMoviesRouter(repo: MovieRepository = prismaMovieRepo) {
  const router = Router();

  router.get('/api/movies/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const result = await searchMoviesCatalog(q);
      res.json(result);
    } catch (error) {
      console.error('GET /api/movies/search error:', error);
      res.status(500).json({ error: '영화 검색에 실패했습니다.' });
    }
  });

  router.get('/api/movies/preferences', async (req, res) => {
    try {
      const userId = resolveRequestUserId(res, req.query.userId);
      const preferences = await repo.listPreferences(userId);
      res.json({ preferences });
    } catch (error) {
      console.error('GET /api/movies/preferences error:', error);
      res.status(500).json({ error: '영화 서랍 조회에 실패했습니다.' });
    }
  });

  router.post('/api/movies/preferences', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        userId?: string;
        nickname?: string;
        tmdbId?: unknown;
        title?: unknown;
        posterPath?: unknown;
        genres?: unknown;
        status?: unknown;
        rating?: unknown;
        note?: unknown;
      };

      const userId = resolveRequestUserId(res, body.userId);
      const tmdbId = Number(body.tmdbId);
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
      if (!Number.isInteger(tmdbId) || tmdbId <= 0 || !title) {
        res.status(400).json({ error: '유효한 영화 ID와 제목을 입력해 주세요.' });
        return;
      }

      const status = body.status === 'WATCHED' ? 'WATCHED' : 'WISH';
      const rawRating = body.rating === null || body.rating === undefined ? null : Number(body.rating);
      const rating =
        rawRating !== null && Number.isFinite(rawRating)
          ? Math.max(0.5, Math.min(5, Math.round(rawRating * 2) / 2))
          : null;
      const genres = Array.isArray(body.genres)
        ? body.genres.filter((g): g is string => typeof g === 'string').slice(0, 6)
        : [];
      const posterPath =
        typeof body.posterPath === 'string' ? body.posterPath.slice(0, 300) : '';
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 300) : '';

      const preference = await repo.upsertPreference({
        userId,
        nickname: typeof body.nickname === 'string' ? body.nickname : undefined,
        tmdbId,
        title,
        posterPath,
        genresJson: JSON.stringify(genres),
        status,
        rating,
        note
      });

      res.status(201).json({ preference });
    } catch (error) {
      console.error('POST /api/movies/preferences error:', error);
      res.status(500).json({ error: '영화 취향 저장에 실패했습니다.' });
    }
  });

  router.get('/api/movies/recommendations', async (req, res) => {
    try {
      const userId = resolveRequestUserId(res, req.query.userId);
      const preferences = await repo.listPreferences(userId);
      const result = recommendMovies(preferences);
      res.json(result);
    } catch (error) {
      console.error('GET /api/movies/recommendations error:', error);
      res.status(500).json({ error: '맞춤 영화 추천 생성에 실패했습니다.' });
    }
  });

  return router;
}
