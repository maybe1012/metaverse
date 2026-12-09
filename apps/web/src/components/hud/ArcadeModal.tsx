import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Heart, RotateCcw, Sparkles, Timer, Trophy, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { apiRequest, getUserId } from '../../lib/api';
import {
  createInitialShooterState,
  GAME_HEIGHT,
  GAME_WIDTH,
  stepShooterState,
  type ShooterState
} from '../../games/pastelShooter';
import {
  ARCADE_GAMES,
  createInitialBubbleState,
  createInitialMoleState,
  popBubbleCell,
  stepBubbleState,
  stepMoleState,
  whackMoleHole,
  type ArcadeGameId,
  type BubbleGameState,
  type MoleGameState
} from '../../games/stressGames';
import { arcadeAudio } from '../../games/arcadeAudio';

interface LeaderboardEntry {
  id: string;
  nickname: string;
  avatarColor: string;
  score: number;
  maxCombo: number;
  enemiesDefeated: number;
}

interface ArcadeModalProps {
  nickname: string;
  initialGame?: ArcadeGameId;
  onClose: () => void;
  onStatusChange: (badge: string) => void;
}

const LOCAL_ARCADE_KEY = 'mellowtown:arcadeLeaderboard';

const BUBBLE_STYLES = {
  pink: 'from-[#FFB6CE] to-[#FF7CA8] border-[#FF9EBB] text-white',
  mint: 'from-[#A7F3D0] to-[#34D399] border-[#6EE7B7] text-[#064E3B]',
  lavender: 'from-[#DDD6FE] to-[#A78BFA] border-[#C4B5FD] text-white',
  butter: 'from-[#FEF08A] to-[#FBBF24] border-[#FDE047] text-[#78350F]',
  star: 'from-[#FDE047] via-[#F472B6] to-[#38BDF8] border-white text-white shadow-lg'
} as const;

export function ArcadeModal({
  nickname,
  initialGame = 'shooter',
  onClose,
  onStatusChange
}: ArcadeModalProps) {
  const userId = useMemo(() => getUserId(), []);
  const [activeGame, setActiveGame] = useState<ArcadeGameId>(initialGame);
  const [muted, setMuted] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isOffline, setIsOffline] = useState(false);

  // Shooter refs & state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<ShooterState>(createInitialShooterState());
  const keysRef = useRef<Set<string>>(new Set());
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const [autoFire, setAutoFire] = useState(true);
  const [shooterHud, setShooterHud] = useState({
    score: 0,
    combo: 0,
    hp: 3,
    wave: 1,
    feverGauge: 0,
    isFever: false,
    gameOver: false,
    maxCombo: 0,
    enemiesDefeated: 0
  });

  // Mole Smash state
  const moleRef = useRef<MoleGameState>(createInitialMoleState());
  const [moleTick, setMoleTick] = useState(0);

  // Bubble Pop state
  const bubbleRef = useRef<BubbleGameState>(createInitialBubbleState());
  const [bubbleTick, setBubbleTick] = useState(0);

  const submittedMapRef = useRef<Record<ArcadeGameId, boolean>>({
    shooter: false,
    mole: false,
    bubble: false
  });

  const activeMeta = useMemo(
    () => ARCADE_GAMES.find((g) => g.id === activeGame) ?? ARCADE_GAMES[0]!,
    [activeGame]
  );

  const loadLeaderboard = useCallback(async () => {
    try {
      const res = await apiRequest<{ leaderboard: LeaderboardEntry[] }>('/api/arcade/leaderboard?limit=8');
      setLeaderboard(res.leaderboard);
      setIsOffline(false);
    } catch {
      setIsOffline(true);
      try {
        const raw = localStorage.getItem(LOCAL_ARCADE_KEY);
        setLeaderboard(raw ? (JSON.parse(raw) as LeaderboardEntry[]) : []);
      } catch {
        setLeaderboard([]);
      }
    }
  }, []);

  const submitScore = useCallback(
    async (gameId: ArcadeGameId, score: number, maxCombo: number, clears: number) => {
      if (submittedMapRef.current[gameId]) return;
      submittedMapRef.current[gameId] = true;
      try {
        await apiRequest('/api/arcade/scores', {
          method: 'POST',
          body: JSON.stringify({
            userId,
            nickname,
            score,
            maxCombo,
            enemiesDefeated: clears
          })
        });
      } catch {
        try {
          const raw = localStorage.getItem(LOCAL_ARCADE_KEY);
          const list = raw ? (JSON.parse(raw) as LeaderboardEntry[]) : [];
          const next = [
            ...list,
            {
              id: `local-${Date.now()}`,
              nickname,
              avatarColor: '#FF9EBB',
              score,
              maxCombo,
              enemiesDefeated: clears
            }
          ]
            .sort((a, b) => b.score - a.score)
            .slice(0, 8);
          localStorage.setItem(LOCAL_ARCADE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
      }
      await loadLeaderboard();
    },
    [loadLeaderboard, nickname, userId]
  );

  useEffect(() => {
    setActiveGame(initialGame);
  }, [initialGame]);

  useEffect(() => {
    onStatusChange(activeMeta.statusBadge);
    void loadLeaderboard();
  }, [activeMeta.statusBadge, loadLeaderboard, onStatusChange]);

  useEffect(() => {
    arcadeAudio.muted = muted;
  }, [muted]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keysRef.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const restartActiveGame = () => {
    submittedMapRef.current[activeGame] = false;
    if (activeGame === 'shooter') {
      stateRef.current = createInitialShooterState();
      pointerRef.current = null;
      setShooterHud({
        score: 0,
        combo: 0,
        hp: 3,
        wave: 1,
        feverGauge: 0,
        isFever: false,
        gameOver: false,
        maxCombo: 0,
        enemiesDefeated: 0
      });
    } else if (activeGame === 'mole') {
      moleRef.current = createInitialMoleState();
      setMoleTick((n) => n + 1);
    } else {
      bubbleRef.current = createInitialBubbleState();
      setBubbleTick((n) => n + 1);
    }
  };

  // Game 1: Shooter 60fps Canvas Loop
  useEffect(() => {
    if (activeGame !== 'shooter') return;
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const state = stateRef.current;
      const keys = keysRef.current;
      let moveX = 0;
      let moveY = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) moveX -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) moveX += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) moveY -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) moveY += 1;

      const firing = autoFire || keys.has('Space');
      const events = stepShooterState(state, {
        dt,
        moveX,
        moveY,
        pointerX: pointerRef.current?.x ?? null,
        pointerY: pointerRef.current?.y ?? null,
        firing
      });

      if (events.shotFired) arcadeAudio.shoot();
      if (events.enemyDefeated) arcadeAudio.hit();
      if (events.feverActivated) arcadeAudio.fever();
      if (events.powerUpCollected) arcadeAudio.powerUp();
      if (events.playerDamaged) arcadeAudio.damage();

      if (state.gameOver && !submittedMapRef.current.shooter) {
        void submitScore('shooter', state.score, state.maxCombo, state.enemiesDefeated);
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.save();
        if (state.shakeTimer > 0) {
          ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
        }
        const grad = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
        grad.addColorStop(0, state.feverTimer > 0 ? '#FFE8C7' : '#FFF0F6');
        grad.addColorStop(1, '#FFF9F0');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

        ctx.fillStyle = 'rgba(255, 183, 206, 0.35)';
        for (let i = 0; i < 12; i += 1) {
          const sx = (i * 43 + 17) % GAME_WIDTH;
          const sy = (i * 71 + now * 0.04) % GAME_HEIGHT;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const pu of state.powerUps) {
          ctx.fillStyle =
            pu.kind === 'heal' ? '#FF85A9' : pu.kind === 'fever' ? '#FFE082' : '#9BE3C8';
          ctx.beginPath();
          ctx.arc(pu.x, pu.y, 12, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#4A3B32';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(pu.kind === 'heal' ? '♥' : pu.kind === 'fever' ? '★' : '⚡', pu.x, pu.y);
        }

        for (const b of state.bullets) {
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const e of state.enemies) {
          ctx.fillStyle =
            e.kind === 'boss' ? '#C9B6F2' : e.kind === 'cloud' ? '#A6DCFA' : '#FFB396';
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();

          ctx.fillStyle = '#4A3B32';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(e.label, e.x, e.y);
        }

        for (const pt of state.particles) {
          ctx.globalAlpha = Math.max(0, pt.life * 2);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        if (state.invincibleTimer <= 0 || Math.floor(now / 80) % 2 === 0) {
          ctx.fillStyle = state.feverTimer > 0 ? '#FFE082' : '#FF9EBB';
          ctx.beginPath();
          ctx.arc(state.playerX, state.playerY, 16, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 3;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();

          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 14px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', state.playerX, state.playerY + 1);
        }
        ctx.restore();
      }

      setShooterHud({
        score: state.score,
        combo: state.combo,
        hp: state.hp,
        wave: state.wave,
        feverGauge: state.feverGauge,
        isFever: state.feverTimer > 0,
        gameOver: state.gameOver,
        maxCombo: state.maxCombo,
        enemiesDefeated: state.enemiesDefeated
      });

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeGame, autoFire, submitScore]);

  // Game 2 & 3: 50ms tick loop for Mole Smash & Bubble Rush
  useEffect(() => {
    if (activeGame === 'shooter') return;
    const id = window.setInterval(() => {
      if (activeGame === 'mole') {
        const ms = moleRef.current;
        stepMoleState(ms, 0.05);
        if (ms.gameOver && !submittedMapRef.current.mole) {
          void submitScore('mole', ms.score, ms.maxCombo, ms.hits);
        }
        setMoleTick((n) => n + 1);
      } else {
        const bs = bubbleRef.current;
        stepBubbleState(bs, 0.05);
        if (bs.gameOver && !submittedMapRef.current.bubble) {
          void submitScore('bubble', bs.score, bs.maxCombo, bs.poppedCount);
        }
        setBubbleTick((n) => n + 1);
      }
    }, 50);
    return () => window.clearInterval(id);
  }, [activeGame, submitScore]);

  const mole = moleRef.current;
  const bubble = bubbleRef.current;
  void moleTick;
  void bubbleTick;

  const currentStats =
    activeGame === 'shooter'
      ? { score: shooterHud.score, combo: shooterHud.combo, maxCombo: shooterHud.maxCombo, clears: shooterHud.enemiesDefeated, gameOver: shooterHud.gameOver }
      : activeGame === 'mole'
        ? { score: mole.score, combo: mole.combo, maxCombo: mole.maxCombo, clears: mole.hits, gameOver: mole.gameOver }
        : { score: bubble.score, combo: bubble.combo, maxCombo: bubble.maxCombo, clears: bubble.poppedCount, gameOver: bubble.gameOver };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#4A3B32]/30 p-3 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border-2 border-white bg-[#FFFDF9]/95 p-4 shadow-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#FCE4D8] pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF0E6] text-2xl">
              {activeMeta.emoji}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold text-[#4A3B32] sm:text-xl">
                  {activeMeta.title}
                </h2>
                {activeGame === 'shooter' && (
                  <span className="rounded-full bg-[#FFF0E6] px-2.5 py-0.5 text-[11px] font-bold text-[#D96B43]">
                    Wave {shooterHud.wave}
                  </span>
                )}
              </div>
              <p className="text-xs text-[#7A655B]">{activeMeta.description}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeGame === 'shooter' && (
              <button
                type="button"
                onClick={() => setAutoFire((prev) => !prev)}
                className={`cursor-pointer rounded-2xl px-3 py-1.5 text-xs font-bold ${
                  autoFire ? 'bg-[#9BE3C8] text-[#215944]' : 'bg-[#F5EAE3] text-[#6B574C]'
                }`}
              >
                자동발사 {autoFire ? 'ON' : 'OFF'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMuted((prev) => !prev)}
              aria-label="음소거"
              className="cursor-pointer rounded-full bg-[#FFF0E6] p-2 text-[#D96B43]"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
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

        {/* 3 Arcade Game Switcher Tabs */}
        <div className="mt-3 flex flex-wrap gap-2">
          {ARCADE_GAMES.map((game) => {
            const isSelected = activeGame === game.id;
            return (
              <button
                key={game.id}
                type="button"
                onClick={() => setActiveGame(game.id)}
                className={`flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-extrabold ${
                  isSelected
                    ? 'border-[#FF9EBB] bg-[#FF9EBB] text-white shadow-sm'
                    : 'border-[#F3E4DC] bg-[#FFF8F4] text-[#6B574C] hover:bg-[#FFEAF2]'
                }`}
              >
                <span>{game.emoji}</span>
                <span>{game.shortName}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-4 grid gap-5 lg:grid-cols-[auto_1fr]">
          {/* Game Stage */}
          <div className="relative mx-auto w-full max-w-[460px] overflow-hidden rounded-3xl border-4 border-[#FFE0CC] shadow-lg">
            {activeGame === 'shooter' ? (
              <>
                <canvas
                  ref={canvasRef}
                  width={GAME_WIDTH}
                  height={GAME_HEIGHT}
                  onPointerMove={(e) => {
                    if (e.buttons === 1 || e.pointerType === 'mouse') {
                      const rect = e.currentTarget.getBoundingClientRect();
                      pointerRef.current = {
                        x: ((e.clientX - rect.left) / rect.width) * GAME_WIDTH,
                        y: ((e.clientY - rect.top) / rect.height) * GAME_HEIGHT
                      };
                    }
                  }}
                  onPointerLeave={() => {
                    pointerRef.current = null;
                  }}
                  className="block w-full cursor-crosshair bg-[#FFF0F6]"
                />
                <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between text-xs font-extrabold">
                  <div className="flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-[#4A3B32] shadow-xs">
                    <span>점수 {shooterHud.score.toLocaleString()}</span>
                    {shooterHud.combo > 1 && (
                      <span className="ml-1 rounded-full bg-[#FFE59E] px-1.5 text-[#8A5A00]">
                        {shooterHud.combo} COMBO
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 shadow-xs">
                    {Array.from({ length: 3 }, (_, i) => (
                      <Heart
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < shooterHud.hp ? 'fill-[#FF85A9] text-[#FF85A9]' : 'text-[#E3D5CE]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {shooterHud.isFever && (
                  <div className="pointer-events-none absolute inset-x-0 top-12 text-center">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE082] px-3 py-1 text-xs font-black text-[#6B4800] shadow-sm">
                      <Zap className="h-3.5 w-3.5" /> FEVER TIME! 점수 2배 + 3방향 발사
                    </span>
                  </div>
                )}
              </>
            ) : activeGame === 'mole' ? (
              <div
                key="mole-stage"
                className="flex h-[520px] flex-col justify-between bg-gradient-to-b from-[#FFF1F6] to-[#FFFDF9] p-4"
              >
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <div className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[#4A3B32] shadow-xs">
                    <span>점수 {mole.score.toLocaleString()}</span>
                    {mole.combo > 1 && (
                      <span className="rounded-full bg-[#FFE59E] px-2 text-[#8A5A00]">
                        {mole.combo} COMBO!
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-[#FFEAF2] px-3 py-1 text-[#C95A82]">
                    <Timer className="h-3.5 w-3.5" />
                    <span>{mole.timeLeft.toFixed(1)}초</span>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 py-2">
                  {mole.holes.map((hole, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onPointerDown={() => {
                        const res = whackMoleHole(moleRef.current, idx);
                        if (res.hitKind === 'bomb') arcadeAudio.bonk(true);
                        else if (res.hitKind) arcadeAudio.bonk(false);
                        setMoleTick((n) => n + 1);
                      }}
                      className={`relative flex h-28 cursor-pointer flex-col items-center justify-center rounded-3xl border-2 transition active:scale-95 ${
                        hole.active
                          ? hole.kind === 'golden'
                            ? 'border-[#FBBF24] bg-gradient-to-b from-[#FEF08A] to-[#FDE047] shadow-lg'
                            : hole.kind === 'bomb'
                              ? 'border-[#FB7185] bg-gradient-to-b from-[#334155] to-[#1E293B] text-white shadow-md'
                              : 'border-[#FF9EBB] bg-gradient-to-b from-[#FFD6E6] to-[#FF9EBB] shadow-md'
                          : hole.whackFlash > 0
                            ? 'border-[#9BE3C8] bg-[#ECFDF5]'
                            : 'border-[#F0DCD2] bg-[#F7ECE6]/80'
                      }`}
                    >
                      {hole.active ? (
                        <>
                          <span className="text-3xl leading-none">
                            {hole.kind === 'golden' ? '👑' : hole.kind === 'bomb' ? '💣' : '👾'}
                          </span>
                          <span
                            className={`mt-1.5 rounded-full px-2 py-0.5 text-[11px] font-black ${
                              hole.kind === 'bomb'
                                ? 'bg-rose-500/80 text-white'
                                : 'bg-white/90 text-[#4A3B32]'
                            }`}
                          >
                            {hole.label}
                          </span>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-[#B8A398]">
                          {hole.whackFlash > 0 ? '💥 팡!' : '•••'}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <p className="text-center text-[11px] font-medium text-[#7A655B]">
                  👾 야근·버그 몬스터와 👑 보너스만 클릭! 💣 폭탄은 피해 주세요!
                </p>
              </div>
            ) : (
              <div
                key="bubble-stage"
                className="flex h-[520px] flex-col justify-between bg-gradient-to-b from-[#ECFDF5] to-[#FFFDF9] p-4"
              >
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <div className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[#4A3B32] shadow-xs">
                    <span>점수 {bubble.score.toLocaleString()}</span>
                    {bubble.combo > 1 && (
                      <span className="rounded-full bg-[#A7F3D0] px-2 text-[#065F46]">
                        {bubble.combo} COMBO!
                      </span>
                    )}
                    {bubble.feverTicks > 0 && (
                      <span className="rounded-full bg-[#FDE047] px-2 text-[#78350F]">1.5x</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-white px-3 py-1 text-[#059669] shadow-xs">
                    <Timer className="h-3.5 w-3.5" />
                    <span>{bubble.timeLeft.toFixed(1)}초</span>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-2.5 py-2">
                  {bubble.cells.map((cell, idx) => (
                    <button
                      key={cell.id}
                      type="button"
                      onPointerDown={() => {
                        const res = popBubbleCell(bubbleRef.current, idx);
                        if (res.popped) {
                          if (res.isStar) arcadeAudio.fever();
                          else arcadeAudio.pop(bubbleRef.current.combo);
                        }
                        setBubbleTick((n) => n + 1);
                      }}
                      className={`flex aspect-square cursor-pointer items-center justify-center rounded-full border-2 text-lg font-black transition active:scale-75 ${
                        cell.lit
                          ? `bg-gradient-to-br ${BUBBLE_STYLES[cell.tone]} scale-100`
                          : cell.popFlash > 0
                            ? 'scale-90 border-[#6EE7B7] bg-[#D1FAE5] text-[#059669]'
                            : 'scale-95 border-[#E2E8F0] bg-white/70 text-transparent'
                      }`}
                    >
                      {cell.lit ? (cell.tone === 'star' ? '★' : '🫧') : cell.popFlash > 0 ? '✨' : '·'}
                    </button>
                  ))}
                </div>

                <p className="inline-flex items-center justify-center gap-1 text-[11px] font-medium text-[#7A655B]">
                  <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />
                  반짝이는 버블을 빠르게 톡톡! ★ 별 버블은 한 줄 전체 클리어!
                </p>
              </div>
            )}

            {currentStats.gameOver && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#4A3B32]/55 p-6 text-center backdrop-blur-xs">
                <div className="w-full max-w-xs rounded-3xl border-2 border-white bg-[#FFFDF9] p-5 shadow-xl">
                  <div className="text-2xl">🎉</div>
                  <h3 className="mt-1 text-lg font-extrabold text-[#4A3B32]">스트레스 해소 완료!</h3>
                  <p className="mt-1 text-xs text-[#7A655B]">
                    최종 점수 <strong className="text-[#FF85A9]">{currentStats.score.toLocaleString()}</strong> · 최대{' '}
                    {currentStats.maxCombo}콤보 · 클리어 {currentStats.clears}회
                  </p>
                  <button
                    type="button"
                    onClick={restartActiveGame}
                    className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#FF9EBB] py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#FF85A9]"
                  >
                    <RotateCcw className="h-4 w-4" /> 다시 한 판!
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Gauge / Guide + Shared Leaderboard */}
          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              {activeGame === 'shooter' ? (
                <div className="rounded-3xl border border-[#F5E4DA] bg-[#FFF8F4] p-4">
                  <div className="flex items-center justify-between text-xs font-extrabold text-[#4A3B32]">
                    <span className="inline-flex items-center gap-1 text-[#E67E51]">
                      <Flame className="h-4 w-4" /> 피버 게이지
                    </span>
                    <span>{shooterHud.isFever ? 'FEVER!' : `${shooterHud.feverGauge}%`}</span>
                  </div>
                  <div className="mt-2 h-3 overflow-hidden rounded-full bg-white">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#FF9EBB] to-[#FFE082] transition-all"
                      style={{ width: `${shooterHud.isFever ? 100 : shooterHud.feverGauge}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-[#7A655B]">
                    조작: <strong>마우스 이동</strong> 또는 <strong>WASD/방향키</strong>
                  </p>
                </div>
              ) : (
                <div className="rounded-3xl border border-[#F5E4DA] bg-[#FFF8F4] p-4">
                  <div className="flex items-center justify-between text-xs font-extrabold text-[#4A3B32]">
                    <span>현재 콤보 / 처치 수</span>
                    <span className="text-[#E67E51]">
                      {currentStats.combo}콤보 · {currentStats.clears}회
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-[#7A655B]">
                    연속으로 빠르게 맞힐수록 콤보 배수가 올라 고득점이 기록됩니다!
                  </p>
                </div>
              )}

              <div className="rounded-3xl border border-[#F5E4DA] bg-white p-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#4A3B32]">
                    <Trophy className="h-4 w-4 text-[#F5B041]" /> 오락실 명예의 전당 TOP 8
                  </h3>
                  <span className="text-[11px] font-bold text-[#9A8174]">
                    {isOffline ? '로컬 기록' : 'DB 랭킹'}
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  {leaderboard.length === 0 ? (
                    <p className="text-xs text-[#9A8174]">첫 하이스코어를 등록해 보세요!</p>
                  ) : (
                    leaderboard.map((entry, idx) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between rounded-2xl bg-[#FFF9F5] px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FFEAF2] font-extrabold text-[#D65A86]">
                            {idx + 1}
                          </span>
                          <span className="font-bold text-[#4A3B32]">{entry.nickname}</span>
                        </div>
                        <div className="font-extrabold text-[#E67E51]">
                          {entry.score.toLocaleString()}점
                          <span className="ml-1.5 text-[10px] font-semibold text-[#9A8174]">
                            ({entry.maxCombo}콤보)
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={restartActiveGame}
              className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#FFE59E] py-2.5 text-xs font-extrabold text-[#6B4800] hover:bg-[#FFD975]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> 새 게임 시작
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
