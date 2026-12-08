export interface MovieCatalogItem {
  tmdbId: number;
  title: string;
  overview: string;
  posterPath: string;
  genres: string[];
  releaseYear: string;
  voteAverage: number;
  trailerYoutubeId?: string;
}

export interface MoviePreferenceRecord {
  id: string;
  userId: string;
  tmdbId: number;
  title: string;
  posterPath: string;
  genresJson: string;
  status: string;
  rating: number | null;
  note: string;
  updatedAt: Date;
}

export interface RecommendedMovie {
  movie: MovieCatalogItem;
  score: number;
  reason: string;
}

export const CURATED_MOVIES: MovieCatalogItem[] = [
  {
    tmdbId: 129,
    title: '센과 치히로의 행방불명',
    overview: '금지된 신들의 세계로 들어간 치히로가 가족을 구하기 위해 펼치는 환상적인 모험.',
    posterPath: 'linear-gradient(135deg,#FFB7CE,#FFE59E)',
    genres: ['애니메이션', '판타지', '가족'],
    releaseYear: '2001',
    voteAverage: 8.5,
    trailerYoutubeId: 'ByXuk9QqQkk'
  },
  {
    tmdbId: 372058,
    title: '너의 이름은.',
    overview: '꿈속에서 몸이 뒤바뀐 도쿄 소년과 시골 소녀가 기적 같은 인연을 이어가는 이야기.',
    posterPath: 'linear-gradient(135deg,#A6DCFA,#C9B6F2)',
    genres: ['애니메이션', '로맨스', '드라마'],
    releaseYear: '2016',
    voteAverage: 8.5,
    trailerYoutubeId: 'xU47nhruN-Q'
  },
  {
    tmdbId: 122906,
    title: '어바웃 타임',
    overview: '시간을 되돌릴 수 있는 능력을 알게 된 팀이 사랑과 일상의 소중함을 깨닫는 로맨스.',
    posterPath: 'linear-gradient(135deg,#FF9EBB,#FFD8E6)',
    genres: ['로맨스', '코미디', '드라마'],
    releaseYear: '2013',
    voteAverage: 7.9,
    trailerYoutubeId: '7OIFdWk83no'
  },
  {
    tmdbId: 313369,
    title: '라라랜드',
    overview: '꿈을 쫓는 재즈 피아니스트와 배우 지망생의 찬란하고 애틋한 사랑과 음악.',
    posterPath: 'linear-gradient(135deg,#C9B6F2,#FFE08A)',
    genres: ['로맨스', '음악', '드라마'],
    releaseYear: '2016',
    voteAverage: 7.9,
    trailerYoutubeId: '0pdqf4P9MB8'
  },
  {
    tmdbId: 4935,
    title: '하울의 움직이는 성',
    overview: '마법에 걸려 할머니가 된 소녀 소피가 움직이는 성의 마법사 하울을 만나며 시작되는 판타지.',
    posterPath: 'linear-gradient(135deg,#9BE3C8,#FFE59E)',
    genres: ['애니메이션', '판타지', '로맨스'],
    releaseYear: '2004',
    voteAverage: 8.4,
    trailerYoutubeId: 'iwROgK94zcM'
  },
  {
    tmdbId: 150540,
    title: '인사이드 아웃',
    overview: '머릿속 감정 본부의 기쁨이와 슬픔이가 소녀의 마음을 지키기 위해 떠나는 모험.',
    posterPath: 'linear-gradient(135deg,#FFE08A,#9BE3C8)',
    genres: ['애니메이션', '코미디', '가족'],
    releaseYear: '2015',
    voteAverage: 7.9,
    trailerYoutubeId: 'yRUAzGQ3nSY'
  },
  {
    tmdbId: 157336,
    title: '인터스텔라',
    overview: '인류의 미래를 구하기 위해 우주로 떠난 탐험가들의 경이로운 시간과 공간의 여정.',
    posterPath: 'linear-gradient(135deg,#A6DCFA,#4A3B32)',
    genres: ['SF', '모험', '드라마'],
    releaseYear: '2014',
    voteAverage: 8.4,
    trailerYoutubeId: 'zSWdZVtXT7E'
  },
  {
    tmdbId: 496243,
    title: '기생충',
    overview: '전원 백수인 기택네 가족이 부유한 박사장 집에 발을 들이면서 벌어지는 예측 불허 블랙코미디.',
    posterPath: 'linear-gradient(135deg,#9BE3C8,#6B574C)',
    genres: ['드라마', '스릴러', '코미디'],
    releaseYear: '2019',
    voteAverage: 8.5,
    trailerYoutubeId: 'jBdRhhSt3Bc'
  },
  {
    tmdbId: 508442,
    title: '소울',
    overview: '재즈 뮤지션을 꿈꾸는 조가 태어나기 전 세상에서 인생의 불꽃을 찾아가는 감동 애니메이션.',
    posterPath: 'linear-gradient(135deg,#A6DCFA,#FFB396)',
    genres: ['애니메이션', '음악', '코미디'],
    releaseYear: '2020',
    voteAverage: 8.1,
    trailerYoutubeId: 'xOsLIiBStEs'
  },
  {
    tmdbId: 8392,
    title: '이웃집 토토로',
    overview: '시골 숲속으로 이사 온 자매가 숲의 정령 토토로를 만나며 펼쳐지는 따뜻한 동화.',
    posterPath: 'linear-gradient(135deg,#9BE3C8,#FFF7EC)',
    genres: ['애니메이션', '판타지', '가족'],
    releaseYear: '1988',
    voteAverage: 8.1,
    trailerYoutubeId: '92a7Hj0ijLs'
  },
  {
    tmdbId: 120467,
    title: '그랜드 부다페스트 호텔',
    overview: '전설적인 호텔 지배인 구스타브와 로비보이 제로가 휘말리는 파스텔 미스터리 어드벤처.',
    posterPath: 'linear-gradient(135deg,#FF9EBB,#C9B6F2)',
    genres: ['코미디', '드라마', '모험'],
    releaseYear: '2014',
    voteAverage: 8.0,
    trailerYoutubeId: '1Fg5iWmQjwk'
  },
  {
    tmdbId: 634649,
    title: '스즈메의 문단속',
    overview: '재난을 부르는 문을 닫기 위해 일본 전역을 여행하는 소녀 스즈메의 판타지 로드무비.',
    posterPath: 'linear-gradient(135deg,#A6DCFA,#FF9EBB)',
    genres: ['애니메이션', '모험', '판타지'],
    releaseYear: '2022',
    voteAverage: 7.9,
    trailerYoutubeId: '5pTcio2hTSw'
  }
];

const TMDB_GENRE_MAP: Record<number, string> = {
  12: '모험',
  14: '판타지',
  16: '애니메이션',
  18: '드라마',
  35: '코미디',
  53: '스릴러',
  878: 'SF',
  10402: '음악',
  10749: '로맨스',
  10751: '가족'
};

export function parseGenresJson(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function computeGenreWeights(preferences: MoviePreferenceRecord[]): Map<string, number> {
  const weights = new Map<string, number>();

  for (const pref of preferences) {
    const genres = parseGenresJson(pref.genresJson);
    let delta = 1.0;
    if (pref.status === 'WISH') {
      delta = 1.6;
    } else if (typeof pref.rating === 'number') {
      delta = pref.rating >= 4 ? pref.rating * 0.75 : pref.rating >= 3 ? 0.5 : -0.6;
    }
    for (const genre of genres) {
      weights.set(genre, (weights.get(genre) ?? 0) + delta);
    }
  }

  return weights;
}

export function recommendMovies(
  preferences: MoviePreferenceRecord[],
  catalog: MovieCatalogItem[] = CURATED_MOVIES,
  limit = 6
): { recommendations: RecommendedMovie[]; topGenres: string[] } {
  const seenIds = new Set(preferences.map((p) => p.tmdbId));
  const weights = computeGenreWeights(preferences);
  const topGenres = Array.from(weights.entries())
    .filter(([, score]) => score > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([genre]) => genre);

  const candidates = catalog.filter((m) => !seenIds.has(m.tmdbId));
  const pool = candidates.length > 0 ? candidates : catalog;

  const scored: RecommendedMovie[] = pool.map((movie) => {
    const matchedGenres: string[] = [];
    let affinity = 0;
    for (const genre of movie.genres) {
      const w = weights.get(genre) ?? 0;
      if (w > 0) matchedGenres.push(genre);
      affinity += w;
    }
    const score = Number((affinity * 2 + movie.voteAverage * 0.5).toFixed(2));
    const reason =
      matchedGenres.length > 0
        ? `${matchedGenres.slice(0, 2).join('·')} 취향 기반`
        : topGenres.length > 0
          ? `${topGenres[0]} 팬들을 위한 힐링 추천`
          : 'MellowTown 인기 큐레이션';
    return { movie, score, reason };
  });

  scored.sort((a, b) => b.score - a.score);
  return {
    recommendations: scored.slice(0, limit),
    topGenres
  };
}

export async function searchMoviesCatalog(
  query: string,
  tmdbApiKey = process.env.TMDB_API_KEY
): Promise<{ source: 'tmdb' | 'curated'; movies: MovieCatalogItem[] }> {
  const trimmed = query.trim();

  if (tmdbApiKey && trimmed) {
    try {
      const url = new URL('https://api.themoviedb.org/3/search/movie');
      url.searchParams.set('api_key', tmdbApiKey);
      url.searchParams.set('language', 'ko-KR');
      url.searchParams.set('query', trimmed);
      const res = await fetch(url.toString(), { signal: AbortSignal.timeout(4000) });
      if (res.ok) {
        const data = (await res.json()) as {
          results?: {
            id: number;
            title?: string;
            overview?: string;
            poster_path?: string | null;
            genre_ids?: number[];
            release_date?: string;
            vote_average?: number;
          }[];
        };
        const mapped: MovieCatalogItem[] = (data.results ?? []).slice(0, 12).map((item) => ({
          tmdbId: item.id,
          title: item.title || '제목 없음',
          overview: item.overview || '줄거리 정보가 없습니다.',
          posterPath: item.poster_path
            ? `https://image.tmdb.org/t/p/w342${item.poster_path}`
            : 'linear-gradient(135deg,#FF9EBB,#FFE59E)',
          genres: (item.genre_ids ?? []).map((id) => TMDB_GENRE_MAP[id]).filter(Boolean) as string[],
          releaseYear: item.release_date?.slice(0, 4) || '',
          voteAverage: Number((item.vote_average ?? 0).toFixed(1))
        }));
        if (mapped.length > 0) {
          return { source: 'tmdb', movies: mapped };
        }
      }
    } catch {
      // Fallback gracefully to curated catalog
    }
  }

  const lower = trimmed.toLowerCase();
  const movies = lower
    ? CURATED_MOVIES.filter(
        (m) =>
          m.title.toLowerCase().includes(lower) ||
          m.overview.toLowerCase().includes(lower) ||
          m.genres.some((g) => g.toLowerCase().includes(lower))
      )
    : CURATED_MOVIES;

  return { source: 'curated', movies };
}
