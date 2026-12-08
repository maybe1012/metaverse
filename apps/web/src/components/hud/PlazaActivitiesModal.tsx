import { useEffect, useRef, useState } from 'react';
import { Check, Eraser, HelpCircle, Palette, Play, Tv, X } from 'lucide-react';
import type { DoodleStroke, RemotePlayer } from '../../lib/useTownMultiplayer';

export type ActivityTab = 'screen' | 'ox' | 'doodle';

interface PlazaActivitiesModalProps {
  initialTab: ActivityTab;
  selfNickname: string;
  remotePlayers: RemotePlayer[];
  sharedVideoId: string;
  oxQuestion: string;
  selfOxVote: '' | 'O' | 'X';
  doodleStrokes: DoodleStroke[];
  onSetSharedVideo: (urlOrId: string) => void;
  onStartOxQuiz: (question: string) => void;
  onVoteOx: (choice: 'O' | 'X') => void;
  onSendStroke: (stroke: DoodleStroke) => void;
  onClearBoard: () => void;
  onClose: () => void;
}

const SCREEN_PRESETS = [
  { label: '☕ 로파이 칠 BGM', id: 'jfKfPfyJRdk' },
  { label: '🌃 서울 야경 드라이브', id: '4xDzrJKXOOY' },
  { label: '🎬 지브리 피아노 모음', id: '7nosDKb0HlU' }
];

const OX_PRESETS = [
  '야식은 치킨이다! (O: 치킨 / X: 떡볶이)',
  '민트초코는 극호다!',
  '재택근무가 출근보다 좋다!'
];

const BRUSH_COLORS = ['#FF9EBB', '#38BDF8', '#34D399', '#FBBF24', '#A78BFA', '#FFFFFF'];

export function PlazaActivitiesModal({
  initialTab,
  selfNickname,
  remotePlayers,
  sharedVideoId,
  oxQuestion,
  selfOxVote,
  doodleStrokes,
  onSetSharedVideo,
  onStartOxQuiz,
  onVoteOx,
  onSendStroke,
  onClearBoard,
  onClose
}: PlazaActivitiesModalProps) {
  const [tab, setTab] = useState<ActivityTab>(initialTab);
  const [videoDraft, setVideoDraft] = useState('');
  const [oxDraft, setOxDraft] = useState('');
  const [brushColor, setBrushColor] = useState(BRUSH_COLORS[0]!);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastPtRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.lineCap = 'round';
    ctx.lineWidth = 4;

    for (const s of doodleStrokes) {
      ctx.strokeStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(s.x1 * canvas.width, s.y1 * canvas.height);
      ctx.lineTo(s.x2 * canvas.width, s.y2 * canvas.height);
      ctx.stroke();
    }
  }, [doodleStrokes, tab]);

  const getNormPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
    };
  };

  const oVoters = [
    ...(selfOxVote === 'O' ? [selfNickname] : []),
    ...remotePlayers.filter((p) => p.oxVote === 'O').map((p) => p.nickname)
  ];
  const xVoters = [
    ...(selfOxVote === 'X' ? [selfNickname] : []),
    ...remotePlayers.filter((p) => p.oxVote === 'X').map((p) => p.nickname)
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/20 bg-slate-900/95 p-5 text-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab('screen')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                tab === 'screen' ? 'bg-sky-500 text-white' : 'bg-white/10 text-slate-300'
              }`}
            >
              <Tv className="h-3.5 w-3.5" /> 공유 스크린
            </button>
            <button
              type="button"
              onClick={() => setTab('ox')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                tab === 'ox' ? 'bg-emerald-500 text-white' : 'bg-white/10 text-slate-300'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5" /> OX 퀴즈
            </button>
            <button
              type="button"
              onClick={() => setTab('doodle')}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                tab === 'doodle' ? 'bg-rose-500 text-white' : 'bg-white/10 text-slate-300'
              }`}
            >
              <Palette className="h-3.5 w-3.5" /> 같이 낙서
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="cursor-pointer rounded-full bg-white/10 p-1.5 text-slate-300 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {tab === 'screen' && (
          <div className="mt-4 space-y-4">
            <div className="aspect-video overflow-hidden rounded-2xl border border-white/10 bg-slate-950">
              {sharedVideoId ? (
                <iframe
                  title="Shared Lounge Screen"
                  src={`https://www.youtube-nocookie.com/embed/${sharedVideoId}`}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-slate-400">
                  <Tv className="h-8 w-8 text-sky-400" />
                  <p>아래 프리셋이나 유튜브 링크를 넣으면 방에 있는 친구들과 동시에 감상할 수 있어요!</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {SCREEN_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSetSharedVideo(p.id)}
                  className="cursor-pointer rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-sky-500/30"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!videoDraft.trim()) return;
                onSetSharedVideo(videoDraft);
                setVideoDraft('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={videoDraft}
                onChange={(e) => setVideoDraft(e.target.value)}
                placeholder="유튜브 영상 URL 또는 ID 붙여넣기..."
                className="flex-1 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs text-white placeholder-slate-400 outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-1 rounded-2xl bg-sky-500 px-4 py-2 text-xs font-bold text-white"
              >
                <Play className="h-3.5 w-3.5" /> 공유 재생
              </button>
            </form>
          </div>
        )}

        {tab === 'ox' && (
          <div className="mt-4 space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!oxDraft.trim()) return;
                onStartOxQuiz(oxDraft);
                setOxDraft('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                maxLength={80}
                value={oxDraft}
                onChange={(e) => setOxDraft(e.target.value)}
                placeholder="친구들에게 던질 OX 질문을 입력하세요..."
                className="flex-1 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs text-white placeholder-slate-400 outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-2xl bg-emerald-500 px-4 py-2 text-xs font-bold text-white"
              >
                질문 띄우기
              </button>
            </form>

            <div className="flex flex-wrap gap-1.5">
              {OX_PRESETS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onStartOxQuiz(q)}
                  className="cursor-pointer rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-slate-200 hover:bg-emerald-500/30"
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-white/15 bg-slate-950/60 p-4">
              <p className="text-center text-sm font-bold text-amber-200">
                {oxQuestion || '아직 진행 중인 OX 퀴즈가 없어요. 위에서 질문을 선택해 보세요!'}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onVoteOx('O')}
                  className={`cursor-pointer rounded-2xl border p-4 text-center transition ${
                    selfOxVote === 'O'
                      ? 'border-emerald-400 bg-emerald-500/25'
                      : 'border-white/15 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <div className="text-2xl">⭕</div>
                  <div className="mt-1 text-sm font-extrabold text-emerald-300">
                    O ({oVoters.length}명)
                  </div>
                  <div className="mt-1 truncate text-[11px] text-slate-300">
                    {oVoters.join(', ') || '아직 없음'}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onVoteOx('X')}
                  className={`cursor-pointer rounded-2xl border p-4 text-center transition ${
                    selfOxVote === 'X'
                      ? 'border-rose-400 bg-rose-500/25'
                      : 'border-white/15 bg-white/5 hover:bg-white/10'
                  }`}
                >
                  <div className="text-2xl">❌</div>
                  <div className="mt-1 text-sm font-extrabold text-rose-300">
                    X ({xVoters.length}명)
                  </div>
                  <div className="mt-1 truncate text-[11px] text-slate-300">
                    {xVoters.join(', ') || '아직 없음'}
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'doodle' && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {BRUSH_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBrushColor(c)}
                    className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 ${
                      brushColor === c ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c }}
                  >
                    {brushColor === c && <Check className="h-3.5 w-3.5 text-slate-900" />}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={onClearBoard}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-rose-500/30"
              >
                <Eraser className="h-3.5 w-3.5" /> 전체 지우기
              </button>
            </div>

            <canvas
              ref={canvasRef}
              width={600}
              height={340}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                lastPtRef.current = getNormPoint(e);
              }}
              onPointerMove={(e) => {
                if (!lastPtRef.current) return;
                const next = getNormPoint(e);
                onSendStroke({
                  x1: lastPtRef.current.x,
                  y1: lastPtRef.current.y,
                  x2: next.x,
                  y2: next.y,
                  color: brushColor
                });
                lastPtRef.current = next;
              }}
              onPointerUp={() => {
                lastPtRef.current = null;
              }}
              onPointerCancel={() => {
                lastPtRef.current = null;
              }}
              className="w-full touch-none rounded-2xl border border-white/15 bg-slate-950 cursor-crosshair"
            />
            <p className="text-center text-[11px] text-slate-400">
              그림은 같은 방에 접속한 친구들에게 실시간으로 공유됩니다!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
