import { describe, expect, it } from 'vitest';
import {
  CURATED_MOVIES,
  recommendMovies,
  searchMoviesCatalog,
  type MoviePreferenceRecord
} from './movieRecommender.js';

function makePref(
  tmdbId: number,
  genres: string[],
  status: 'WISH' | 'WATCHED',
  rating: number | null
): MoviePreferenceRecord {
  return {
    id: `p-${tmdbId}`,
    userId: 'u1',
    tmdbId,
    title: 'test',
    posterPath: '',
    genresJson: JSON.stringify(genres),
    status,
    rating,
    note: '',
    updatedAt: new Date()
  };
}

describe('movieRecommender', () => {
  it('ranks movies matching high-rated user genres first with clear reason', () => {
    const prefs: MoviePreferenceRecord[] = [
      makePref(129, ['애니메이션', '판타지'], 'WATCHED', 5),
      makePref(122906, ['로맨스'], 'WISH', null)
    ];

    const { recommendations, topGenres } = recommendMovies(prefs, CURATED_MOVIES, 4);
    expect(topGenres).toContain('애니메이션');
    expect(recommendations).toHaveLength(4);
    // Should exclude already-seen tmdbId 129 and 122906
    expect(recommendations.some((r) => r.movie.tmdbId === 129)).toBe(false);
    expect(recommendations[0]?.reason).toContain('취향 기반');
  });

  it('falls back to curated Korean movies when TMDB key is absent', async () => {
    const res = await searchMoviesCatalog('토토로', '');
    expect(res.source).toBe('curated');
    expect(res.movies[0]?.title).toContain('토토로');
  });
});
