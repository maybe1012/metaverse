import http from 'node:http';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createMoviesRouter, type MovieRepository } from './movies.js';
import type { MoviePreferenceRecord } from '../services/movieRecommender.js';

function createMemoryMovieRepo(): MovieRepository {
  const prefs: MoviePreferenceRecord[] = [];
  return {
    async listPreferences(userId) {
      return prefs.filter((p) => p.userId === userId);
    },
    async upsertPreference(input) {
      const idx = prefs.findIndex(
        (p) => p.userId === input.userId && p.tmdbId === input.tmdbId
      );
      const record: MoviePreferenceRecord = {
        id: idx >= 0 ? prefs[idx]!.id : `m-${prefs.length + 1}`,
        userId: input.userId,
        tmdbId: input.tmdbId,
        title: input.title,
        posterPath: input.posterPath,
        genresJson: input.genresJson,
        status: input.status,
        rating: input.rating,
        note: input.note,
        updatedAt: new Date()
      };
      if (idx >= 0) prefs[idx] = record;
      else prefs.unshift(record);
      return record;
    }
  };
}

describe('movies API routes', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use(createMoviesRouter(createMemoryMovieRepo()));
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (addr && typeof addr === 'object') {
      baseUrl = `http://127.0.0.1:${addr.port}`;
    }
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('searches movies, saves preference, and generates personalized recommendations', async () => {
    const searchRes = await fetch(`${baseUrl}/api/movies/search?q=${encodeURIComponent('라라')}`);
    expect(searchRes.status).toBe(200);
    const searchJson = (await searchRes.json()) as { movies: { title: string }[] };
    expect(searchJson.movies[0]?.title).toContain('라라랜드');

    const prefRes = await fetch(`${baseUrl}/api/movies/preferences`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'u1',
        tmdbId: 313369,
        title: '라라랜드',
        genres: ['로맨스', '음악'],
        status: 'WATCHED',
        rating: 5,
        note: '인생 뮤지컬 영화'
      })
    });
    expect(prefRes.status).toBe(201);

    const recRes = await fetch(`${baseUrl}/api/movies/recommendations?userId=u1`);
    expect(recRes.status).toBe(200);
    const recJson = (await recRes.json()) as {
      topGenres: string[];
      recommendations: { reason: string }[];
    };
    expect(recJson.topGenres).toContain('로맨스');
    expect(recJson.recommendations.length).toBeGreaterThan(0);
  });
});
