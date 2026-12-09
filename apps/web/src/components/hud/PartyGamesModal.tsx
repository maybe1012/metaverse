import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Crown, PartyPopper, X } from 'lucide-react';
import type { LadderGameView, RpsChoice, RpsGameView } from '../../lib/useTownMultiplayer';

interface PartyGamesModalProps {
  selfId: string;
  connected: boolean;
  rps: RpsGameView | null;
  ladder: LadderGameView | null;
  send: (type: string, payload?: unknown) => void;
  onClose: () => void;
}

type PartyTab = 'rps' | 'ladder';

const HANDS: { id: RpsChoice; emoji: string; label: string }[] = [
  { id: 'scissors', emoji: '✌️', label: '가위' },
  { id: 'rock', emoji: '✊', label: '바위' },
  { id: 'paper', emoji: '🖐️', label: '보' }
];
const HAND_EMOJI: Record<RpsChoice, string> = { scissors: '✌️', rock: '✊', paper: '🖐️' };

/** One soft colour per ladder participant. */
const LADDER_COLORS = ['#FF85A9', '#5BC8A4', '#A78BFA', '#60A5FA', '#FB923C', '#F472B6', '#34D399', '#FBBF24'];

const primaryButton =
  'cursor-pointer rounded-2xl bg-gradient-to-r from-[#FF85A9] to-[#B794F4] px-5 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50';
const softButton =
  'cursor-pointer rounded-2xl border border-[#F0DCD2] bg-white/90 px-4 py-2 text-xs font-bold text-[#3A2D28] hover:bg-[#FFF0F5] disabled:cursor-not-allowed disabled:opacity-50';

function useCountdown(deadlineAt: number, active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [active, deadlineAt]);
  return active ? Math.max(0, Math.ceil((deadlineAt - now) / 1000)) : 0;
}

function RpsPanel({
  selfId,
  game,
  send
}: {
  selfId: string;
  game: RpsGameView;
  send: (type: string, payload?: unknown) => void;
}) {
  const me = game.players.find((p) => p.id === selfId);
  const joined = Boolean(me);
  const secondsLeft = useCountdown(game.deadlineAt, game.phase === 'choosing');
  const winner = game.players.find((p) => p.id === game.winnerId);
  const aliveCount = game.players.filter((p) => p.alive).length;

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-[#F1E4DC] bg-white/70 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold text-[#7D6B63]">
            참가자 {game.players.length}명
            {game.phase !== 'lobby' && ` · ${game.round}라운드 · 생존 ${aliveCount}명`}
          </span>
          {game.phase === 'choosing' && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                secondsLeft <= 3 ? 'bg-[#FFE4EC] text-[#D6336C]' : 'bg-[#E8F8F1] text-[#1F8A62]'
              }`}
            >
              ⏱ {secondsLeft}초
            </span>
          )}
        </div>

        {game.players.length === 0 ? (
          <p className="py-4 text-center text-[11px] font-medium text-[#A8958C]">
            아직 참가자가 없어요. 먼저 참여해 보세요!
          </p>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {game.players.map((player) => {
              const knockedOutNow = game.lastEliminated.includes(player.id);
              return (
                <div
                  key={player.id}
                  className={`flex flex-col items-center rounded-2xl border px-2 py-2 text-center transition ${
                    player.id === game.winnerId
                      ? 'border-[#FDE68A] bg-[#FFFBEB]'
                      : player.alive
                        ? 'border-[#F1E4DC] bg-white/90'
                        : 'border-[#EFE7E2] bg-[#F6F1EE] opacity-60'
                  }`}
                >
                  <span className="text-2xl leading-none">
                    {player.choice
                      ? HAND_EMOJI[player.choice]
                      : game.phase === 'choosing' && player.alive
                        ? player.chosen
                          ? '✅'
                          : '🤔'
                        : player.alive
                          ? '🙂'
                          : '💤'}
                  </span>
                  <span className="mt-1 max-w-full truncate text-[11px] font-bold text-[#3A2D28]">
                    {player.nickname}
                    {player.id === selfId && ' (나)'}
                  </span>
                  <span className="text-[10px] font-semibold text-[#8C776E]">
                    {player.id === game.winnerId
                      ? '🏆 우승'
                      : !player.alive
                        ? knockedOutNow
                          ? '방금 탈락'
                          : '탈락'
                        : game.phase === 'choosing'
                          ? player.chosen
                            ? '선택 완료'
                            : '고르는 중'
                          : game.phase === 'lobby'
                            ? '대기 중'
                            : '생존'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {game.phase === 'lobby' && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-medium text-[#8C776E]">
            2명 이상 모이면 시작할 수 있어요. 제한 시간 10초 안에 내지 않으면 탈락!
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className={softButton}
              onClick={() => send(joined ? 'rps_leave' : 'rps_join')}
            >
              {joined ? '참여 취소' : '✋ 참여하기'}
            </button>
            <button
              type="button"
              className={primaryButton}
              disabled={!joined || game.players.length < 2}
              onClick={() => send('rps_start')}
            >
              게임 시작
            </button>
          </div>
        </div>
      )}

      {game.phase === 'choosing' && (
        <div className="rounded-2xl border border-[#F1E4DC] bg-white/70 p-3 text-center">
          {me?.alive ? (
            me.chosen ? (
              <p className="py-3 text-xs font-bold text-[#3A2D28]">
                선택 완료! 다른 친구들을 기다리는 중이에요…
              </p>
            ) : (
              <>
                <p className="text-xs font-bold text-[#3A2D28]">무엇을 낼까요?</p>
                <div className="mt-2 flex justify-center gap-2.5">
                  {HANDS.map((hand) => (
                    <button
                      key={hand.id}
                      type="button"
                      aria-label={hand.label}
                      onClick={() => send('rps_choose', hand.id)}
                      className="flex h-20 w-20 cursor-pointer flex-col items-center justify-center rounded-3xl border border-[#F0DCD2] bg-white text-3xl shadow-sm transition hover:-translate-y-0.5 hover:border-[#FF85A9] hover:bg-[#FFF5F8] active:scale-95"
                    >
                      <span>{hand.emoji}</span>
                      <span className="mt-1 text-[11px] font-bold text-[#6B574C]">{hand.label}</span>
                    </button>
                  ))}
                </div>
              </>
            )
          ) : (
            <p className="py-3 text-xs font-bold text-[#8C776E]">
              {joined ? '탈락했어요. 남은 친구들을 응원해 주세요 📣' : '관전 중이에요 👀'}
            </p>
          )}
        </div>
      )}

      {game.phase === 'reveal' && (
        <div className="rounded-2xl border border-[#F1E4DC] bg-white/70 p-3 text-center text-xs font-bold text-[#3A2D28]">
          {game.lastResult === 'draw' && '비겼어요! 같은 멤버로 다시 한 판 🔁'}
          {game.lastResult === 'win' && `${game.lastEliminated.length}명 탈락! 잠시 후 다음 라운드로 넘어가요`}
          {game.lastResult === 'timeout' &&
            (aliveCount === 0 ? '아무도 내지 않았어요 😴' : '시간 안에 내지 않은 친구는 탈락!')}
        </div>
      )}

      {game.phase === 'finished' && (
        <div className="rounded-3xl border border-[#FDE68A] bg-gradient-to-br from-[#FFFBEB] to-[#FFF0F5] p-4 text-center">
          {winner ? (
            <>
              <Crown className="mx-auto h-7 w-7 text-[#F59E0B]" />
              <p className="mt-1 text-base font-extrabold text-[#3A2D28]">{winner.nickname} 우승!</p>
              <p className="text-[11px] font-medium text-[#8C776E]">{game.round}라운드 만에 최종 우승 🎉</p>
            </>
          ) : (
            <p className="text-sm font-extrabold text-[#3A2D28]">우승자 없이 끝났어요</p>
          )}
          <button type="button" className={`${primaryButton} mt-3`} onClick={() => send('rps_reset')}>
            다시 하기
          </button>
        </div>
      )}
    </div>
  );
}

const COLUMN_WIDTH = 84;
const ROW_HEIGHT = 22;

function LadderPanel({
  selfId,
  game,
  send
}: {
  selfId: string;
  game: LadderGameView;
  send: (type: string, payload?: unknown) => void;
}) {
  const [nameDraft, setNameDraft] = useState('');
  const [resultDrafts, setResultDrafts] = useState<Record<number, string>>({});
  const columns = game.entries.length;
  const selfAdded = game.entries.some((e) => e.ownerId === selfId);
  const isSetup = game.phase === 'setup';
  const width = Math.max(columns, 2) * COLUMN_WIDTH;
  const height = (game.rows + 1) * ROW_HEIGHT;
  const columnX = (col: number) => (col + 0.5) * COLUMN_WIDTH;
  const rowY = (row: number) => row * ROW_HEIGHT;
  const pathD = (points: [number, number][]) =>
    points.map(([c, r], idx) => `${idx === 0 ? 'M' : 'L'} ${columnX(c)} ${rowY(r)}`).join(' ');
  const walkingIndex = game.phase === 'revealing' ? game.revealed : -1;
  const finishedCount = game.phase === 'done' ? columns : game.revealed;
  const reachedColumns = new Set(game.paths.slice(0, finishedCount).map((p) => p.endColumn));

  // Drafts belong to one round of setup only
  useEffect(() => {
    if (!isSetup) setResultDrafts({});
  }, [isSetup]);

  const addName = () => {
    const clean = nameDraft.trim();
    if (!clean) return;
    send('ladder_add', { name: clean });
    setNameDraft('');
  };

  return (
    <div className="space-y-3">
      {isSetup && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={softButton}
            disabled={selfAdded || columns >= 8}
            onClick={() => send('ladder_add', { self: true })}
          >
            {selfAdded ? '참여 완료 ✔' : '🙋 나도 참여'}
          </button>
          <form
            className="flex min-w-0 flex-1 items-center gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              addName();
            }}
          >
            <input
              type="text"
              value={nameDraft}
              maxLength={10}
              onChange={(e) => setNameDraft(e.target.value)}
              placeholder="이름을 적어 참여자 추가"
              className="min-w-0 flex-1 rounded-2xl border border-[#EFE2DA] bg-white/90 px-3 py-2 text-xs font-medium text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
            />
            <button type="submit" className={softButton} disabled={!nameDraft.trim() || columns >= 8}>
              추가
            </button>
          </form>
        </div>
      )}

      {columns === 0 ? (
        <p className="rounded-2xl border border-dashed border-[#EBDCD3] bg-white/60 py-8 text-center text-[11px] font-medium text-[#A8958C]">
          참여자를 추가하면 세로줄이 하나씩 생겨요 (최대 8명)
        </p>
      ) : (
        <div className="no-scrollbar overflow-x-auto rounded-2xl border border-[#F1E4DC] bg-white/70 p-3">
          <div className="mx-auto" style={{ width }}>
            {/* Names on top */}
            <div className="flex">
              {game.entries.map((entry, idx) => (
                <div key={entry.id} className="flex flex-col items-center px-1" style={{ width: COLUMN_WIDTH }}>
                  <span
                    className={`flex w-full items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 text-[11px] font-bold text-white ${
                      idx === walkingIndex ? 'ring-2 ring-[#FDE68A]' : ''
                    }`}
                    style={{ backgroundColor: LADDER_COLORS[idx % LADDER_COLORS.length] }}
                  >
                    <span className="truncate">{entry.name}</span>
                    {isSetup && (
                      <button
                        type="button"
                        aria-label={`${entry.name} 빼기`}
                        onClick={() => send('ladder_remove', entry.id)}
                        className="cursor-pointer rounded-full p-0.5 hover:bg-white/30"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </span>
                </div>
              ))}
            </div>

            {/* The ladder */}
            <svg width={width} height={height} className="block" role="img" aria-label="사다리">
              {game.entries.map((entry, idx) => (
                <line
                  key={entry.id}
                  x1={columnX(idx)}
                  x2={columnX(idx)}
                  y1={0}
                  y2={height}
                  stroke="#D9C8BE"
                  strokeWidth={4}
                  strokeLinecap="round"
                />
              ))}
              {game.rungs.map((line, rowIdx) =>
                line.map((hasRung, col) =>
                  hasRung ? (
                    <line
                      key={`${rowIdx}-${col}`}
                      x1={columnX(col)}
                      x2={columnX(col + 1)}
                      y1={rowY(rowIdx + 1)}
                      y2={rowY(rowIdx + 1)}
                      stroke="#D9C8BE"
                      strokeWidth={4}
                      strokeLinecap="round"
                    />
                  ) : null
                )
              )}
              {isSetup && columns >= 2 && (
                <g>
                  <rect
                    x={COLUMN_WIDTH * 0.25}
                    y={ROW_HEIGHT * 1.4}
                    width={width - COLUMN_WIDTH * 0.5}
                    height={height - ROW_HEIGHT * 2.8}
                    rx={18}
                    fill="#FFF7F0"
                    stroke="#F1E4DC"
                  />
                  <text x={width / 2} y={height / 2 + 5} textAnchor="middle" fontSize={13} fontWeight={700} fill="#A8958C">
                    🙈 발표하면 사다리가 공개돼요
                  </text>
                </g>
              )}
              {/* Finished walks stay as soft coloured trails */}
              {game.paths.slice(0, finishedCount).map((path, idx) => (
                <path
                  key={`done-${idx}`}
                  d={pathD(path.points)}
                  fill="none"
                  stroke={LADDER_COLORS[idx % LADDER_COLORS.length]}
                  strokeOpacity={0.45}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
              {/* The participant walking down right now */}
              {walkingIndex >= 0 && game.paths[walkingIndex] && (
                <motion.path
                  key={`walk-${walkingIndex}`}
                  d={pathD(game.paths[walkingIndex].points)}
                  fill="none"
                  stroke={LADDER_COLORS[walkingIndex % LADDER_COLORS.length]}
                  strokeWidth={6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  strokeDasharray="1 1"
                  initial={{ strokeDashoffset: 1 }}
                  animate={{ strokeDashoffset: 0 }}
                  transition={{ duration: (game.stepMs / 1000) * 0.8, ease: 'linear' }}
                />
              )}
            </svg>

            {/* Results at the bottom, written by the participants */}
            <div className="flex">
              {game.results.map((result, idx) => (
                <div key={idx} className="px-1" style={{ width: COLUMN_WIDTH }}>
                  {isSetup ? (
                    <input
                      type="text"
                      maxLength={12}
                      aria-label={`${idx + 1}번 결과`}
                      value={resultDrafts[idx] ?? result}
                      placeholder="결과"
                      onChange={(e) => setResultDrafts((prev) => ({ ...prev, [idx]: e.target.value }))}
                      onBlur={() => {
                        const draft = resultDrafts[idx];
                        if (draft !== undefined && draft !== result) send('ladder_result', { index: idx, text: draft });
                        setResultDrafts((prev) => {
                          const next = { ...prev };
                          delete next[idx];
                          return next;
                        });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                      }}
                      className="w-full rounded-xl border border-[#EFE2DA] bg-white px-1.5 py-1 text-center text-[11px] font-semibold text-[#3A2D28] outline-none focus:border-[#FF9EBB]"
                    />
                  ) : (
                    <div
                      className={`truncate rounded-xl px-1.5 py-1 text-center text-[11px] font-bold transition ${
                        reachedColumns.has(idx)
                          ? 'bg-[#FFF0F5] text-[#3A2D28] ring-1 ring-[#FF9EBB]'
                          : 'bg-[#F4EAE4] text-[#8C776E]'
                      }`}
                    >
                      {result}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {isSetup ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] font-medium text-[#8C776E]">
            아래 칸에 결과를 함께 적어 주세요. 비워 둔 칸은 “통과”가 돼요.
          </p>
          <button type="button" className={primaryButton} disabled={columns < 2} onClick={() => send('ladder_start')}>
            📣 발표하기
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#F1E4DC] bg-white/70 p-3">
          {walkingIndex >= 0 && game.entries[walkingIndex] && (
            <p className="mb-2 text-center text-xs font-bold text-[#3A2D28]">
              🚶 {game.entries[walkingIndex].name} 내려가는 중…
            </p>
          )}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {game.entries.slice(0, finishedCount).map((entry, idx) => (
              <div
                key={entry.id}
                className="rounded-2xl border border-[#F1E4DC] bg-white px-2 py-1.5 text-center"
              >
                <div className="truncate text-[11px] font-bold" style={{ color: LADDER_COLORS[idx % LADDER_COLORS.length] }}>
                  {entry.name}
                </div>
                <div className="truncate text-xs font-extrabold text-[#3A2D28]">
                  {game.results[game.paths[idx]?.endColumn ?? idx]}
                </div>
              </div>
            ))}
          </div>
          {game.phase === 'done' && (
            <div className="mt-3 flex justify-center">
              <button type="button" className={primaryButton} onClick={() => send('ladder_reset')}>
                같은 멤버로 다시 하기
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Games the whole room plays together in the arcade: RPS knockout and the ladder game. */
export function PartyGamesModal({ selfId, connected, rps, ladder, send, onClose }: PartyGamesModalProps) {
  const [tab, setTab] = useState<PartyTab>('rps');

  // Ask for the current state: a game may already be running when the window opens
  useEffect(() => {
    if (connected) send('party_sync');
  }, [connected, send]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181326]/45 p-3 backdrop-blur-md sm:p-5"
      onClick={onClose}
    >
      <div
        className="app-glass-light max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-3xl p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[#9BE3C8] to-[#C9B6F2] text-white shadow-sm">
              <PartyPopper className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold tracking-tight text-[#3A2D28] sm:text-lg">같이 하는 게임</h2>
              <p className="text-[11px] font-medium text-[#8C776E]">같은 방 친구들과 실시간으로 함께해요</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="cursor-pointer rounded-full bg-[#FFEAF2] p-2 text-[#C94B77] hover:bg-[#FFD6E6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-1 rounded-2xl bg-[#F4EAE4] p-1">
          {[
            { id: 'rps' as PartyTab, label: '✊ 가위바위보 토너먼트' },
            { id: 'ladder' as PartyTab, label: '🪜 사다리 타기' }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`cursor-pointer rounded-xl py-1.5 text-xs font-bold transition ${
                tab === item.id ? 'bg-white text-[#3A2D28] shadow-sm' : 'text-[#7D6B63] hover:text-[#3A2D28]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="mt-3">
          {!connected ? (
            <p className="py-10 text-center text-xs font-bold text-[#8C776E]">
              서버에 연결되면 함께 게임할 수 있어요. 잠시만 기다려 주세요…
            </p>
          ) : tab === 'rps' ? (
            rps ? <RpsPanel selfId={selfId} game={rps} send={send} /> : <p className="py-10 text-center text-xs font-bold text-[#8C776E]">불러오는 중…</p>
          ) : ladder ? (
            <LadderPanel selfId={selfId} game={ladder} send={send} />
          ) : (
            <p className="py-10 text-center text-xs font-bold text-[#8C776E]">불러오는 중…</p>
          )}
        </div>
      </div>
    </div>
  );
}
