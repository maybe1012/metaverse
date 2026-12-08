import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, Film, Search, Sparkles, Star, X } from 'lucide-react';
import { apiRequest, getUserId } from '../../lib/api';

interface MovieItem {
  tmdbId: number;
  title: string;
  overview: string;
  posterPath: string;
  genres: string[];
  releaseYear: string;
  voteAverage: number;
  trailerYoutubeId?: string;
}

interface MoviePreferenceItem {
  id: string;
  tmdbId: number;
  title: string;
  posterPath: string;
  genresJson: string;
  status: 'WISH' | 'WATCHED';
  rating: number | null;
  note: string;
}

interface RecommendationItem {
  movie: MovieItem;
  score: number;
  reason: string;
}

interface CinemaModalProps {
  nickname: string;
  onStatusChange: (badge: string) => void;
  onClose: () => void;
}

const FALLBACK_MOVIES: MovieItem[] = [
  {
    tmdbId: 129,
    title: '센과 치히로의 행방불명',
    overview: '금지된 신들의 세계로 들어간 치히로의 환상적인 모험.',
    posterPath: 'linear-gradient(135deg,#FFB7CE,#FFE59E)',
    genres: ['애니메이션', '판타지', '가족'],
    releaseYear: '2001',
    voteAverage: 8.5
  },
  {
    tmdbId: 122906,
    title: '어바웃 타임',
    overview: '시간을 되돌릴 수 있는 팀이 일상의 소중함을 깨닫는 로맨스.',
    posterPath: 'linear-gradient(135deg,#FF9EBB,#FFD8E6)',
    genres: ['로맨스', '코미디', '드라마'],
    releaseYear: '2013',
    voteAverage: 7.9
  },
  {
    tmdbId: 313369,
    title: '라라랜드',
    overview: '재즈 피아니스트와 배우 지망생의 꿈과 사랑을 담은 뮤지컬 영화.',
    posterPath: 'linear-gradient(135deg,#C9B6F2,#FFE08A)',
    genres: ['로맨스', '음악', '드라마'],
    releaseYear: '2016',
    voteAverage: 7.9
  }
];

const LOCAL_MOVIE_KEY = 'mellowtown:moviePrefs';

export function CinemaModal({ nickname, onStatusChange, onClose }: CinemaModalProps) {
  const userId = useMemo(() => getUserId(), []);
  const [tab, setTab] = useState<'explore' | 'drawer'>('explore');
  const [query, setQuery] = useState('');
  const [movies, setMovies] = useState<MovieItem[]>([]);
  const [source, setSource] = useState<'tmdb' | 'curated'>('curated');
  const [preferences, setPreferences] = useState<MoviePreferenceItem[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [topGenres, setTopGenres] = useState<string[]>([]);
  const [selected, setSelected] = useState<MovieItem | null>(null);
  const [statusDraft, setStatusDraft] = useState<'WISH' | 'WATCHED'>('WISH');
  const [ratingDraft, setRatingDraft] = useState<number>(4.5);
  const [noteDraft, setNoteDraft] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadPreferencesAndRecs = useCallback(async () => {
    try {
      const [prefRes, recRes] = await Promise.all([
        apiRequest<{ preferences: MoviePreferenceItem[] }>(
          `/api/movies/preferences?userId=${encodeURIComponent(userId)}`
        ),
        apiRequest<{ recommendations: RecommendationItem[]; topGenres: string[] }>(
          `/api/movies/recommendations?userId=${encodeURIComponent(userId)}`
        )
      ]);
      setPreferences(prefRes.preferences);
      setRecommendations(recRes.recommendations);
      setTopGenres(recRes.topGenres);
    } catch {
      try {
        const raw = localStorage.getItem(LOCAL_MOVIE_KEY);
        const local = raw ? (JSON.parse(raw) as MoviePreferenceItem[]) : [];
        setPreferences(local);
        setRecommendations(
          FALLBACK_MOVIES.map((movie) => ({
            movie,
            score: movie.voteAverage,
            reason: 'MellowTown 오프라인 추천'
          }))
        );
      } catch {
        setPreferences([]);
      }
    }
  }, [userId]);

  const runSearch = useCallback(async (q: string) => {
    try {
      const res = await apiRequest<{ source: 'tmdb' | 'curated'; movies: MovieItem[] }>(
        `/api/movies/search?q=${encodeURIComponent(q)}`
      );
      setMovies(res.movies);
      setSource(res.source);
    } catch {
      const lower = q.trim().toLowerCase();
      setMovies(
        lower
          ? FALLBACK_MOVIES.filter((m) => m.title.toLowerCase().includes(lower))
          : FALLBACK_MOVIES
      );
      setSource('curated');
    }
  }, []);

  useEffect(() => {
    onStatusChange('🍿 영화 탐색 중');
    void runSearch('');
    void loadPreferencesAndRecs();
  }, [loadPreferencesAndRecs, onStatusChange, runSearch]);

  const openEditor = (movie: MovieItem) => {
    const existing = preferences.find((p) => p.tmdbId === movie.tmdbId);
    setSelected(movie);
    setStatusDraft(existing?.status ?? 'WISH');
    setRatingDraft(existing?.rating ?? 4.5);
    setNoteDraft(existing?.note ?? '');
    setFeedback('');
  };

  const handleSavePreference = async () => {
    if (!selected) return;
    try {
      await apiRequest('/api/movies/preferences', {
        method: 'POST',
        body: JSON.stringify({
          userId,
          nickname,
          tmdbId: selected.tmdbId,
          title: selected.title,
          posterPath: selected.posterPath,
          genres: selected.genres,
          status: statusDraft,
          rating: statusDraft === 'WATCHED' ? ratingDraft : null,
          note: noteDraft
        })
      });
    } catch {
      const nextItem: MoviePreferenceItem = {
        id: `local-${selected.tmdbId}`,
        tmdbId: selected.tmdbId,
        title: selected.title,
        posterPath: selected.posterPath,
        genresJson: JSON.stringify(selected.genres),
        status: statusDraft,
        rating: statusDraft === 'WATCHED' ? ratingDraft : null,
        note: noteDraft
      };
      const next = [nextItem, ...preferences.filter((p) => p.tmdbId !== selected.tmdbId)];
      localStorage.setItem(LOCAL_MOVIE_KEY, JSON.stringify(next));
    }
    setFeedback(`"${selected.title}" 서랍에 저장 완료! 맞춤 추천을 새로고침했어요.`);
    setSelected(null);
    await loadPreferencesAndRecs();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#4A3B32]/30 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-3xl border-2 border-white bg-[#FFFDF9]/95 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#FCE3EB] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFEAF1] text-2xl">
              🎬
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-[#4A3B32]">피치 블라썸 영화관</h2>
                <span className="rounded-full bg-[#FFEAF1] px-2.5 py-0.5 text-[11px] font-bold text-[#D65A86]">
                  {source === 'tmdb' ? 'TMDB 실시간 검색' : '큐레이션 한국어 카탈로그'}
                </span>
              </div>
              <p className="text-xs text-[#7A655B]">
                보고 싶은 영화를 서랍에 담고 별점을 남기면 취향에 딱 맞는 영화를 추천해 드려요.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-2xl bg-[#FFF2F6] p-1">
              <button
                type="button"
                onClick={() => setTab('explore')}
                className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-extrabold ${
                  tab === 'explore' ? 'bg-[#FF8FAB] text-white' : 'text-[#7A655B]'
                }`}
              >
                검색 · 맞춤추천
              </button>
              <button
                type="button"
                onClick={() => setTab('drawer')}
                className={`cursor-pointer rounded-xl px-3.5 py-1.5 text-xs font-extrabold ${
                  tab === 'drawer' ? 'bg-[#FF8FAB] text-white' : 'text-[#7A655B]'
                }`}
              >
                내 영화 서랍 ({preferences.length})
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="cursor-pointer rounded-full bg-[#FFEAF2] p-2 text-[#C95A82]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {feedback && (
          <div className="mt-3 rounded-2xl bg-[#E7F9F1] px-4 py-2 text-xs font-bold text-[#2F8F6D]">
            {feedback}
          </div>
        )}

        {tab === 'explore' ? (
          <div className="mt-5 space-y-6">
            {/* Search Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch(query);
              }}
              className="flex flex-wrap gap-2"
            >
              <div className="relative flex-1">
                <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A78F83]" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="영화 제목이나 장르(예: 애니메이션, 로맨스) 검색..."
                  className="w-full rounded-2xl border border-[#F5DCE6] bg-white py-2.5 pr-4 pl-10 text-xs font-semibold text-[#4A3B32] outline-none focus:border-[#FF8FAB]"
                />
              </div>
              <button
                type="submit"
                className="cursor-pointer rounded-2xl bg-[#FF8FAB] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#F47396]"
              >
                검색
              </button>
            </form>

            {/* Personalized Recommendations */}
            <section className="rounded-3xl border border-[#FCE3EB] bg-[#FFF7FA] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#4A3B32]">
                  <Sparkles className="h-4 w-4 text-[#FF8FAB]" /> 나를 위한 취향 맞춤 추천
                </h3>
                {topGenres.length > 0 && (
                  <span className="text-[11px] font-bold text-[#D65A86]">
                    선호 장르 TOP: {topGenres.join(' · ')}
                  </span>
                )}
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {recommendations.slice(0, 3).map((rec) => (
                  <div
                    key={rec.movie.tmdbId}
                    className="flex flex-col justify-between rounded-2xl border border-white bg-white p-3.5 shadow-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-[#FFEAF1] px-2.5 py-0.5 text-[10px] font-extrabold text-[#C95A82]">
                          {rec.reason}
                        </span>
                        <span className="text-xs font-bold text-[#E6A100]">
                          ★ {rec.movie.voteAverage}
                        </span>
                      </div>
                      <h4 className="mt-2 text-sm font-extrabold text-[#4A3B32]">
                        {rec.movie.title}
                      </h4>
                      <p className="mt-1 line-clamp-2 text-[11px] text-[#7A655B]">
                        {rec.movie.overview}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditor(rec.movie)}
                      className="mt-3 cursor-pointer rounded-xl bg-[#FFEAF2] py-1.5 text-xs font-bold text-[#C95A82] hover:bg-[#FFD6E6]"
                    >
                      서랍에 담기 / 평가
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Search Results Grid */}
            <section>
              <h3 className="text-xs font-extrabold text-[#7A655B]">영화 카탈로그 ({movies.length})</h3>
              <div className="mt-2.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {movies.map((movie) => {
                  const isGradient = movie.posterPath.startsWith('linear-gradient');
                  const saved = preferences.find((p) => p.tmdbId === movie.tmdbId);
                  return (
                    <div
                      key={movie.tmdbId}
                      className="flex gap-3 rounded-3xl border border-[#F4E4DC] bg-white p-3 shadow-xs"
                    >
                      <div
                        className="flex h-24 w-17 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-white shadow-inner"
                        style={
                          isGradient
                            ? { background: movie.posterPath }
                            : { backgroundColor: '#FFEAF1' }
                        }
                      >
                        {!isGradient && movie.posterPath ? (
                          <img
                            src={movie.posterPath}
                            alt={movie.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Film className="h-6 w-6 opacity-80" />
                        )}
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <h4 className="truncate text-sm font-extrabold text-[#4A3B32]">
                            {movie.title}
                          </h4>
                          <p className="text-[11px] font-semibold text-[#9A8174]">
                            {movie.releaseYear} · {movie.genres.slice(0, 2).join(', ')}
                          </p>
                          <p className="mt-1 line-clamp-2 text-[11px] text-[#6B574C]">
                            {movie.overview}
                          </p>
                        </div>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-[#E6A100]">
                            ★ {movie.voteAverage}
                          </span>
                          <button
                            type="button"
                            onClick={() => openEditor(movie)}
                            className="cursor-pointer rounded-xl bg-[#FFF0F5] px-2.5 py-1 text-[11px] font-extrabold text-[#D65A86] hover:bg-[#FFE0EB]"
                          >
                            {saved ? (saved.status === 'WATCHED' ? '✓ 봤어요' : '♥ 찜함') : '+ 기록하기'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        ) : (
          /* My Movie Drawer */
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {preferences.length === 0 ? (
              <p className="col-span-full py-10 text-center text-xs text-[#9A8174]">
                아직 저장한 영화가 없어요. 검색 탭에서 영화를 찜하거나 별점을 남겨보세요!
              </p>
            ) : (
              preferences.map((pref) => (
                <div
                  key={pref.id}
                  className="flex items-start justify-between gap-3 rounded-3xl border border-[#F5E4DA] bg-white p-4"
                >
                  <div>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        pref.status === 'WATCHED'
                          ? 'bg-[#E7F9F1] text-[#2F8F6D]'
                          : 'bg-[#FFEAF2] text-[#C95A82]'
                      }`}
                    >
                      {pref.status === 'WATCHED' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <Bookmark className="h-3 w-3" />
                      )}
                      {pref.status === 'WATCHED' ? '봤어요' : '보고 싶어요'}
                    </span>
                    <h4 className="mt-1.5 text-sm font-extrabold text-[#4A3B32]">{pref.title}</h4>
                    {pref.note && <p className="mt-1 text-xs text-[#6B574C]">“{pref.note}”</p>}
                  </div>
                  {pref.rating && (
                    <div className="flex items-center gap-1 rounded-2xl bg-[#FFF8E6] px-2.5 py-1 text-xs font-extrabold text-[#C78D20]">
                      <Star className="h-3.5 w-3.5 fill-[#FFD54F] text-[#F5B041]" />
                      {pref.rating}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Movie Preference Editor Modal */}
        {selected && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#4A3B32]/35 p-4">
            <div className="w-full max-w-md rounded-3xl border-2 border-white bg-[#FFFDF9] p-5 shadow-2xl">
              <h3 className="text-base font-extrabold text-[#4A3B32]">{selected.title}</h3>
              <p className="mt-1 text-xs text-[#7A655B]">{selected.genres.join(' · ')}</p>

              {selected.trailerYoutubeId && (
                <a
                  href={`https://www.youtube.com/watch?v=${selected.trailerYoutubeId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-xs font-bold text-[#D65A86] underline"
                >
                  ▶ 유튜브 예고편 보기
                </a>
              )}

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => setStatusDraft('WISH')}
                  className={`flex-1 cursor-pointer rounded-2xl py-2 text-xs font-extrabold ${
                    statusDraft === 'WISH'
                      ? 'bg-[#FF9EBB] text-white'
                      : 'bg-[#FFF0F5] text-[#6B574C]'
                  }`}
                >
                  ♥ 보고 싶어요
                </button>
                <button
                  type="button"
                  onClick={() => setStatusDraft('WATCHED')}
                  className={`flex-1 cursor-pointer rounded-2xl py-2 text-xs font-extrabold ${
                    statusDraft === 'WATCHED'
                      ? 'bg-[#66C7A3] text-white'
                      : 'bg-[#E7F9F1] text-[#2F8F6D]'
                  }`}
                >
                  ✓ 봤어요
                </button>
              </div>

              {statusDraft === 'WATCHED' && (
                <div className="mt-3">
                  <label className="text-xs font-bold text-[#6B574C]">
                    내 별점: ★ {ratingDraft}
                  </label>
                  <input
                    type="range"
                    min={0.5}
                    max={5}
                    step={0.5}
                    value={ratingDraft}
                    onChange={(e) => setRatingDraft(Number(e.target.value))}
                    className="mt-1 w-full accent-[#FF8FAB]"
                  />
                </div>
              )}

              <div className="mt-3">
                <label className="text-xs font-bold text-[#6B574C]">한줄 감상평</label>
                <input
                  type="text"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="기억에 남는 장면이나 감상을 남겨보세요"
                  className="mt-1 w-full rounded-2xl border border-[#F3DCE5] bg-white px-3 py-2 text-xs text-[#4A3B32]"
                />
              </div>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="cursor-pointer rounded-2xl bg-[#F2E7E0] px-4 py-2 text-xs font-bold text-[#6B574C]"
                >
                  취소
                </button>
                <button
                  type="button"
                  onClick={() => void handleSavePreference()}
                  className="cursor-pointer rounded-2xl bg-[#FF8FAB] px-5 py-2 text-xs font-extrabold text-white"
                >
                  저장하기
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
