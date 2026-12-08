import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Disc3,
  Heart,
  ListMusic,
  Mic,
  MicOff,
  Music2,
  Plus,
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

const PRESET_MR_SONGS = [
  { title: '밤양갱 (MR)', artist: '비비', youtubeUrl: 'https://www.youtube.com/watch?v=baJ5x04R7wM' },
  { title: '벚꽃 엔딩 (가라오케)', artist: '버스커 버스커', youtubeUrl: 'https://www.youtube.com/watch?v=tXV7DFvSefo' },
  { title: '첫 눈처럼 너에게 가겠다 (MR)', artist: '에일리', youtubeUrl: 'https://www.youtube.com/watch?v=6rS7OUGXUik' }
];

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
  const [keyOffset, setKeyOffset] = useState(0);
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
      keyOffset
    });
    setTitle('');
    setArtist('');
    setYoutubeUrl('');
    setFeedback('예약 목록에 추가되었어요!');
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
                      ? '유튜브 링크를 함께 넣으면 MR 영상이 바로 재생됩니다.'
                      : '아래에서 노래를 예약하거나 추천 MR을 선택해 보세요.'}
                  </p>
                </div>
              )}

              {currentSong && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#3A2C54] px-4 py-3 text-xs">
                  <div>
                    <span className="font-extrabold text-[#FFE59E]">♪ {currentSong.title}</span>
                    <span className="ml-2 text-[#D9CEF7]">
                      {currentSong.artist} · {currentSong.keyOffset >= 0 ? `+${currentSong.keyOffset}` : currentSong.keyOffset}키 · 예약: {currentSong.requestedBy}
                    </span>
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

            {/* Reserve Song Form */}
            <form
              onSubmit={handleReserve}
              className="space-y-3 rounded-3xl border border-[#E5DAFC] bg-[#FAF7FF] p-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#4A3B32]">
                  <Music2 className="h-4 w-4 text-[#9D82DE]" /> 곡 예약하기
                </h3>
                <div className="flex flex-wrap gap-1">
                  {PRESET_MR_SONGS.map((preset) => (
                    <button
                      key={preset.title}
                      type="button"
                      onClick={() => {
                        setTitle(preset.title);
                        setArtist(preset.artist);
                        setYoutubeUrl(preset.youtubeUrl);
                      }}
                      className="cursor-pointer rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#6B4BB8] hover:bg-[#EDE4FF]"
                    >
                      + {preset.title.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="곡 제목 (필수)"
                  className="rounded-2xl border border-[#E5DAFC] bg-white px-3 py-2 text-xs text-[#4A3B32]"
                />
                <input
                  type="text"
                  value={artist}
                  onChange={(e) => setArtist(e.target.value)}
                  placeholder="가수 이름"
                  className="rounded-2xl border border-[#E5DAFC] bg-white px-3 py-2 text-xs text-[#4A3B32]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={youtubeUrl}
                  onChange={(e) => setYoutubeUrl(e.target.value)}
                  placeholder="유튜브 MR URL (선택)"
                  className="min-w-[180px] flex-1 rounded-2xl border border-[#E5DAFC] bg-white px-3 py-2 text-xs text-[#4A3B32]"
                />
                <div className="flex items-center gap-1 rounded-2xl bg-white px-3 py-1.5 text-xs font-bold text-[#4A3B32]">
                  <span>키:</span>
                  <button
                    type="button"
                    onClick={() => setKeyOffset((k) => Math.max(-4, k - 1))}
                    className="cursor-pointer px-1 text-[#7E57C2]"
                  >
                    -
                  </button>
                  <span>{keyOffset >= 0 ? `+${keyOffset}` : keyOffset}</span>
                  <button
                    type="button"
                    onClick={() => setKeyOffset((k) => Math.min(4, k + 1))}
                    className="cursor-pointer px-1 text-[#7E57C2]"
                  >
                    +
                  </button>
                </div>
                <button
                  type="submit"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-2xl bg-[#A98DF0] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#9373E6]"
                >
                  <Plus className="h-3.5 w-3.5" /> 예약
                </button>
              </div>
            </form>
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
                        <div className="text-[11px] text-[#9A8174]">
                          선호 키 {fav.keyOffset >= 0 ? `+${fav.keyOffset}` : fav.keyOffset}
                          {fav.memo ? ` · "${fav.memo}"` : ''}
                        </div>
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
