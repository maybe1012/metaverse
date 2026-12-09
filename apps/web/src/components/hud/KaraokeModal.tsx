import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Disc3,
  Heart,
  ListMusic,
  Mic,
  MicOff,
  Music2,
  Plus,
  Search,
  SkipForward,
  Trash2,
  X
} from 'lucide-react';
import { apiRequest, getUserId } from '../../lib/api';
import type { KaraokeQueueItem } from '../../lib/useTownMultiplayer';

interface FavoriteSongItem {
  id: string;
  title: string;
  artist: string;
  youtubeUrl: string;
  keyOffset: number;
  memo: string;
  singCount: number;
  lastSungAt: string;
}

interface KaraokeModalProps {
  nickname: string;
  connected: boolean;
  micOn: boolean;
  currentSong: KaraokeQueueItem | null;
  queue: KaraokeQueueItem[];
  onAddSong: (song: {
    title: string;
    artist: string;
    youtubeUrl: string;
    keyOffset: number;
  }) => void;
  onRemoveSong: (id: string) => void;
  onNextSong: () => void;
  onToggleMic: () => void;
  onStatusChange: (badge: string) => void;
  onClose: () => void;
}

/** Quick searches. Songs are looked up live, so a deleted video can never be suggested. */
const QUICK_SEARCHES = ['밤양갱', '벚꽃 엔딩', '좋은 날', '첫눈처럼 너에게 가겠다'];

interface KaraokeVideo {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
}

const LOCAL_KARAOKE_KEY = 'mellowtown:karaokeFavorites';

function extractSafeYoutubeId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./, '');
    let id = '';
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0] ?? '';
    else if (host === 'youtube.com' || host === 'm.youtube.com') {
      id = u.searchParams.get('v') ?? (u.pathname.split('/')[2] ?? '');
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function KaraokeModal({
  nickname,
  connected,
  micOn,
  currentSong,
  queue,
  onAddSong,
  onRemoveSong,
  onNextSong,
  onToggleMic,
  onStatusChange,
  onClose
}: KaraokeModalProps) {
  const userId = useMemo(() => getUserId(), []);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [searchText, setSearchText] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<KaraokeVideo[] | null>(null);
  const [searchNotice, setSearchNotice] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const [memo, setMemo] = useState('');
  const [favorites, setFavorites] = useState<FavoriteSongItem[]>([]);
  const [feedback, setFeedback] = useState('');

  const loadFavorites = useCallback(async () => {
    try {
      const res = await apiRequest<{ favorites: FavoriteSongItem[] }>(
        `/api/karaoke/favorites?userId=${encodeURIComponent(userId)}`
      );
      setFavorites(res.favorites);
    } catch {
      try {
        const raw = localStorage.getItem(LOCAL_KARAOKE_KEY);
        setFavorites(raw ? (JSON.parse(raw) as FavoriteSongItem[]) : []);
      } catch {
        setFavorites([]);
      }
    }
  }, [userId]);

  useEffect(() => {
    onStatusChange('🎤 열창 중');
    void loadFavorites();
  }, [loadFavorites, onStatusChange]);

  const handleReserve = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddSong({
      title: title.trim(),
      artist: artist.trim() || '미상',
      youtubeUrl: youtubeUrl.trim(),
      keyOffset: 0
    });
    setTitle('');
    setArtist('');
    setYoutubeUrl('');
    setFeedback('예약 목록에 추가되었어요!');
  };

  const runSearch = async (text: string) => {
    const q = text.trim();
    if (!q || searching) return;
    setSearching(true);
    setSearchNotice('');
    try {
      const res = await apiRequest<{ available: boolean; videos: KaraokeVideo[]; notice?: string }>(
        `/api/karaoke/search?q=${encodeURIComponent(q)}`
      );
      if (!res.available) {
        setResults(null);
        setManualOpen(true);
        setSearchNotice('지금은 검색을 쓸 수 없어요. 유튜브 주소를 붙여 넣어 예약해 주세요.');
      } else {
        setResults(res.videos);
        setSearchNotice(res.notice ?? (res.videos.length === 0 ? '검색 결과가 없어요. 다른 제목으로 찾아보세요.' : ''));
        if (res.notice) setManualOpen(true);
      }
    } catch (error) {
      setResults(null);
      setManualOpen(true);
      setSearchNotice(
        error instanceof Error && error.message.includes('로그인')
          ? '검색은 로그인한 뒤에 쓸 수 있어요. 유튜브 주소로는 바로 예약할 수 있어요.'
          : '검색에 실패했어요. 유튜브 주소를 붙여 넣어 예약해 주세요.'
      );
    } finally {
      setSearching(false);
    }
  };

  const reserveVideo = (video: KaraokeVideo) => {
    onAddSong({
      title: video.title.slice(0, 80),
      artist: video.channel || '미상',
      youtubeUrl: `https://www.youtube.com/watch?v=${video.videoId}`,
      keyOffset: 0
    });
    setFeedback(`"${video.title}" 예약 목록에 추가되었어요!`);
  };

  const handleLogCurrentAndNext = async () => {
    if (!currentSong) return;
    try {
      await apiRequest('/api/karaoke/logs', {
        method: 'POST',
        body: JSON.stringify({
          userId,
          nickname,
          title: currentSong.title,
          artist: currentSong.artist,
          youtubeUrl: currentSong.youtubeUrl,
          keyOffset: currentSong.keyOffset,
          memo
        })
      });
    } catch {
      const next = [...favorites];
      const existing = next.find(
        (f) => f.title === currentSong.title && f.artist === currentSong.artist
      );
      if (existing) {
        existing.singCount += 1;
        existing.lastSungAt = new Date().toISOString();
      } else {
        next.unshift({
          id: `local-${Date.now()}`,
          title: currentSong.title,
          artist: currentSong.artist,
          youtubeUrl: currentSong.youtubeUrl,
          keyOffset: currentSong.keyOffset,
          memo,
          singCount: 1,
          lastSungAt: new Date().toISOString()
        });
      }
      next.sort((a, b) => b.singCount - a.singCount);
      localStorage.setItem(LOCAL_KARAOKE_KEY, JSON.stringify(next));
    }

    setMemo('');
    setFeedback(`"${currentSong.title}" 완창 기록이 내 애창곡에 저장되었어요!`);
    onNextSong();
    await loadFavorites();
  };

  const currentVideoId = currentSong ? extractSafeYoutubeId(currentSong.youtubeUrl) : null;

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
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDE4FF] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2ECFF] text-2xl">
              🎤
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-[#4A3B32]">스타라이트 노래방</h2>
                <span className="rounded-full bg-[#F2ECFF] px-2.5 py-0.5 text-[11px] font-bold text-[#7E57C2]">
                  {connected ? '공유 예약 큐 실시간 동기화' : '싱글 모드'}
                </span>
              </div>
              <p className="text-xs text-[#7A655B]">
                친구와 예약 큐를 공유하고 유튜브 MR에 맞춰 함께 부른 애창곡을 기록하세요.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMic}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-extrabold ${
                micOn ? 'bg-[#9BE3C8] text-[#215944]' : 'bg-[#F2ECFF] text-[#6B4BB8]'
              }`}
            >
              {micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
              {micOn ? '보이스 ON' : '보이스 OFF'}
            </button>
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
          <div className="mt-3 rounded-2xl bg-[#F2ECFF] px-4 py-2 text-xs font-bold text-[#6B4BB8]">
            {feedback}
          </div>
        )}

        <div className="mt-5 grid gap-5 lg:grid-cols-[1.15fr_1fr]">
          {/* Left: Stage Screen + Queue + Reserve Form */}
          <div className="space-y-4">
            <div className="overflow-hidden rounded-3xl border border-[#E5DAFC] bg-[#2D2240] text-white shadow-lg">
              {currentVideoId ? (
                <div className="aspect-video w-full">
                  <iframe
                    title={currentSong?.title ?? 'Karaoke MR'}
                    src={`https://www.youtube-nocookie.com/embed/${currentVideoId}`}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div className="flex aspect-video flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#4D3B73] to-[#2C2142] p-6 text-center">
                  <Disc3 className="h-10 w-10 animate-spin text-[#C9B6F2]" />
                  <p className="text-sm font-extrabold">
                    {currentSong ? `${currentSong.title} — ${currentSong.artist}` : '무대가 비어 있어요!'}
                  </p>
                  <p className="text-xs text-[#D6C9F5]">
                    {currentSong
                      ? '영상이 없는 예약이에요. 검색해서 예약하면 MR 영상이 재생됩니다.'
                      : '아래에서 노래를 검색해 예약해 보세요.'}
                  </p>
                </div>
              )}

              {currentSong && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#3A2C54] px-4 py-3 text-xs">
                  <div>
                    <span className="font-extrabold text-[#FFE59E]">♪ {currentSong.title}</span>
                    <span className="ml-2 text-[#D9CEF7]">
                      {currentSong.artist} · 예약: {currentSong.requestedBy}
                    </span>
                    {currentVideoId && (
                      <a
                        href={`https://www.youtube.com/watch?v=${currentVideoId}`}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-2 text-[11px] font-bold text-[#C9B6F2] underline underline-offset-2"
                      >
                        영상이 안 나오면 유튜브에서 열기 ↗
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={memo}
                      onChange={(e) => setMemo(e.target.value)}
                      placeholder="한줄 메모(예: 1절 굿)"
                      className="w-32 rounded-xl bg-white/15 px-2.5 py-1 text-[11px] text-white placeholder-[#D6C9F5] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleLogCurrentAndNext()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#C9B6F2] px-3 py-1.5 font-extrabold text-[#2C2142] hover:bg-[#B79CED]"
                    >
                      <SkipForward className="h-3.5 w-3.5" /> 완창 저장 & 다음곡
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Search and reserve */}
            <div className="space-y-3 rounded-3xl border border-[#E5DAFC] bg-[#FAF7FF] p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A3B32]">
                <Music2 className="h-4 w-4 text-[#9D82DE]" /> 노래 검색해서 예약하기
              </h3>
              <form
                className="flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void runSearch(searchText);
                }}
              >
                <input
                  type="text"
                  value={searchText}
                  maxLength={60}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="곡 제목이나 가수 (예: 밤양갱)"
                  aria-label="노래 검색"
                  className="min-w-0 flex-1 rounded-2xl border border-[#E5DAFC] bg-white px-3 py-2 text-xs text-[#4A3B32] outline-none focus:border-[#A98DF0]"
                />
                <button
                  type="submit"
                  disabled={!searchText.trim() || searching}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-2xl bg-[#A98DF0] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#9373E6] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Search className="h-3.5 w-3.5" /> {searching ? '찾는 중…' : '검색'}
                </button>
              </form>
              <div className="flex flex-wrap gap-1">
                {QUICK_SEARCHES.map((word) => (
                  <button
                    key={word}
                    type="button"
                    onClick={() => {
                      setSearchText(word);
                      void runSearch(word);
                    }}
                    className="cursor-pointer rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#6B4BB8] hover:bg-[#EDE4FF]"
                  >
                    {word}
                  </button>
                ))}
              </div>

              {searchNotice && <p className="text-[11px] font-bold text-[#8C6BD6]">{searchNotice}</p>}

              {results && results.length > 0 && (
                <ul className="max-h-64 space-y-1.5 overflow-y-auto" aria-label="검색 결과">
                  {results.map((video) => (
                    <li key={video.videoId} className="flex items-center gap-2.5 rounded-2xl bg-white p-1.5">
                      <img
                        src={video.thumbnail}
                        alt=""
                        loading="lazy"
                        className="h-12 w-20 shrink-0 rounded-xl object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-[#4A3B32]">{video.title}</div>
                        <div className="truncate text-[11px] text-[#9A8174]">{video.channel}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => reserveVideo(video)}
                        className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-[#F2ECFF] px-3 py-1.5 text-[11px] font-extrabold text-[#6B4BB8] hover:bg-[#E5DAFC]"
                      >
                        <Plus className="h-3 w-3" /> 예약
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <button
                type="button"
                onClick={() => setManualOpen((open) => !open)}
                aria-expanded={manualOpen}
                className="cursor-pointer text-[11px] font-bold text-[#8C7468] underline-offset-2 hover:underline"
              >
                {manualOpen ? '▾' : '▸'} 유튜브 주소로 직접 예약
              </button>
              {manualOpen && (
                <form onSubmit={handleReserve} className="space-y-2">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="곡 제목 (필수)"
                      className="rounded-2xl border border-[#E5DAFC] bg-white px-3 py-2 text-xs text-[#4A3B32] outline-none focus:border-[#A98DF0]"
                    />
                    <input
                      type="text"
                      value={artist}
                      onChange={(e) => setArtist(e.target.value)}
                      placeholder="가수 이름"
                      className="rounded-2xl border border-[#E5DAFC] bg-white px-3 py-2 text-xs text-[#4A3B32] outline-none focus:border-[#A98DF0]"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="유튜브 영상 주소"
                      className="min-w-0 flex-1 rounded-2xl border border-[#E5DAFC] bg-white px-3 py-2 text-xs text-[#4A3B32] outline-none focus:border-[#A98DF0]"
                    />
                    <button
                      type="submit"
                      disabled={!title.trim()}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-2xl bg-[#A98DF0] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#9373E6] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Plus className="h-3.5 w-3.5" /> 예약
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Right: Shared Queue + My Favorites TOP */}
          <div className="space-y-4">
            <div className="rounded-3xl border border-[#E5DAFC] bg-white p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A3B32]">
                <ListMusic className="h-4 w-4 text-[#9D82DE]" /> 실시간 예약 대기열 ({queue.length})
              </h3>
              <div className="mt-2.5 max-h-40 space-y-2 overflow-y-auto">
                {queue.length === 0 ? (
                  <p className="text-xs text-[#9A8174]">대기 중인 예약 곡이 없습니다.</p>
                ) : (
                  queue.map((item, idx) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-2xl bg-[#FAF7FF] px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-extrabold text-[#7E57C2]">{idx + 1}. </span>
                        <span className="font-bold text-[#4A3B32]">{item.title}</span>
                        <span className="ml-1.5 text-[#8C7468]">
                          ({item.artist} · {item.requestedBy})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveSong(item.id)}
                        aria-label="삭제"
                        className="cursor-pointer text-[#C95A82] hover:opacity-75"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-[#E5DAFC] bg-white p-4">
              <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A3B32]">
                <Heart className="h-4 w-4 fill-[#FF9EBB] text-[#FF85A9]" /> 내 애창곡 TOP
              </h3>
              <div className="mt-2.5 max-h-56 space-y-2 overflow-y-auto">
                {favorites.length === 0 ? (
                  <p className="text-xs text-[#9A8174]">
                    곡을 부르고 &lsquo;완창 저장 &amp; 다음곡&rsquo;을 누르면 애창곡 순위가 쌓입니다!
                  </p>
                ) : (
                  favorites.map((fav, idx) => (
                    <div
                      key={fav.id}
                      className="flex items-center justify-between rounded-2xl bg-[#FFF9FC] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0 flex-1 pr-2">
                        <div className="font-extrabold text-[#4A3B32]">
                          {idx + 1}. {fav.title}{' '}
                          <span className="font-semibold text-[#8C7468]">- {fav.artist}</span>
                        </div>
                        {fav.memo && <div className="text-[11px] text-[#9A8174]">&ldquo;{fav.memo}&rdquo;</div>}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="rounded-full bg-[#F2ECFF] px-2 py-0.5 font-extrabold text-[#6B4BB8]">
                          {fav.singCount}회
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onAddSong({
                              title: fav.title,
                              artist: fav.artist,
                              youtubeUrl: fav.youtubeUrl,
                              keyOffset: fav.keyOffset
                            })
                          }
                          className="cursor-pointer rounded-xl bg-[#FFEAF2] px-2 py-1 text-[11px] font-bold text-[#C95A82]"
                        >
                          다시예약
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
