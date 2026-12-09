import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crown, Flame, Heart, RotateCcw, Timer, Trophy, Volume2, VolumeX, X, Zap } from 'lucide-react';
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
  createInitialMoleState,
  getArcadeTier,
  stepMoleState,
  whackMoleHole,
  type ArcadeGameId,
  type MoleGameState
} from '../../games/stressGames';
import {
  createInitialMergeState,
  dropMergePiece,
  MERGE_DANGER_Y,
  MERGE_SPAWN_Y,
  MERGE_TIERS,
  MERGE_WALL_LEFT,
  MERGE_WALL_RIGHT,
  setMergeCursor,
  stepMergeState,
  type SweetMergeState
} from '../../games/sweetMerge';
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

export function ArcadeModal({
  nickname,
  initialGame = 'merge',
  onClose,
  onStatusChange
}: ArcadeModalProps) {
  const userId = useMemo(() => getUserId(), []);
  const [activeGame, setActiveGame] = useState<ArcadeGameId>(initialGame);
  const [muted, setMuted] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isOffline, setIsOffline] = useState(false);

  // Game 1: Sweet Merge (Watermelon-style 2D Physics Dessert Merge)
  const mergeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mergeRef = useRef<SweetMergeState>(createInitialMergeState());
  const [mergeHud, setMergeHud] = useState({
    score: 0,
    combo: 0,
    maxCombo: 0,
    merges: 0,
    nextLevel: 1,
    highestLevel: 0,
    dangerRatio: 0,
    gameOver: false
  });

  // Game 2: Magic Heart Shooter
  const shooterCanvasRef = useRef<HTMLCanvasElement | null>(null);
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

  // Game 3: Lucky Smash (3-Life Reflex Challenge)
  const moleRef = useRef<MoleGameState>(createInitialMoleState());
  const [moleTick, setMoleTick] = useState(0);

  const submittedMapRef = useRef<Record<ArcadeGameId, boolean>>({
    merge: false,
    shooter: false,
    mole: false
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
    if (activeGame === 'merge') {
      mergeRef.current = createInitialMergeState();
      setMergeHud({
        score: 0,
        combo: 0,
        maxCombo: 0,
        merges: 0,
        nextLevel: 1,
        highestLevel: 0,
        dangerRatio: 0,
        gameOver: false
      });
    } else if (activeGame === 'shooter') {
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
    } else {
      moleRef.current = createInitialMoleState();
      setMoleTick((n) => n + 1);
    }
  };

  // Game 1: Sweet Merge 60fps Canvas Loop
  useEffect(() => {
    if (activeGame !== 'merge') return;
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min(0.035, (now - lastTime) / 1000);
      lastTime = now;

      const ms = mergeRef.current;
      const keys = keysRef.current;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) setMergeCursor(ms, ms.cursorX - 280 * dt);
      if (keys.has('ArrowRight') || keys.has('KeyD')) setMergeCursor(ms, ms.cursorX + 280 * dt);

      const ev = stepMergeState(ms, dt);
      if (ev.merged) arcadeAudio.pop(ev.comboCount);
      if (ms.gameOver && !submittedMapRef.current.merge) {
        arcadeAudio.damage();
        void submitScore('merge', ms.score, ms.maxCombo, ms.merges);
      }

      const canvas = mergeCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        const bgGrad = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
        bgGrad.addColorStop(0, '#FFF1F6');
        bgGrad.addColorStop(1, '#FFFDF9');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

        // Bakery jar / container borders
        ctx.strokeStyle = '#FBCFE8';
        ctx.lineWidth = 4;
        ctx.strokeRect(
          MERGE_WALL_LEFT,
          MERGE_DANGER_Y - 12,
          MERGE_WALL_RIGHT - MERGE_WALL_LEFT,
          GAME_HEIGHT - 18 - (MERGE_DANGER_Y - 12)
        );

        // Danger Overflow Line
        ctx.save();
        ctx.setLineDash([7, 6]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = ms.dangerTimer > 0.4 ? '#F43F5E' : '#FDA4AF';
        ctx.beginPath();
        ctx.moveTo(MERGE_WALL_LEFT, MERGE_DANGER_Y);
        ctx.lineTo(MERGE_WALL_RIGHT, MERGE_DANGER_Y);
        ctx.stroke();
        ctx.restore();

        // Aim guide & Pending Piece
        if (!ms.gameOver && ms.dropCooldown <= 0.15) {
          const curTier = MERGE_TIERS[ms.currentLevel] ?? MERGE_TIERS[0]!;
          ctx.save();
          ctx.setLineDash([4, 5]);
          ctx.strokeStyle = 'rgba(244, 114, 182, 0.4)';
          ctx.beginPath();
          ctx.moveTo(ms.cursorX, MERGE_SPAWN_Y);
          ctx.lineTo(ms.cursorX, GAME_HEIGHT - 22);
          ctx.stroke();
          ctx.restore();

          ctx.fillStyle = curTier.color;
          ctx.beginPath();
          ctx.arc(ms.cursorX, MERGE_SPAWN_Y, curTier.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = curTier.rim;
          ctx.stroke();
          ctx.font = `${Math.max(14, Math.round(curTier.radius * 0.9))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(curTier.emoji, ms.cursorX, MERGE_SPAWN_Y + 1);
        }

        // Settled & Bouncing Dessert Bodies
        for (const b of ms.bodies) {
          const t = MERGE_TIERS[b.level] ?? MERGE_TIERS[0]!;
          ctx.fillStyle = t.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(b.x - b.radius * 0.28, b.y - b.radius * 0.28, b.radius * 0.2, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fill();

          ctx.font = `${Math.max(14, Math.round(b.radius * 0.92))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(t.emoji, b.x, b.y + 2);
        }

        // Sparkle merge burst particles
        for (const pt of ms.particles) {
          ctx.globalAlpha = Math.max(0, pt.life * 2);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }

      setMergeHud({
        score: ms.score,
        combo: ms.combo,
        maxCombo: ms.maxCombo,
        merges: ms.merges,
        nextLevel: ms.nextLevel,
        highestLevel: ms.highestLevel,
        dangerRatio: Math.min(100, Math.round((ms.dangerTimer / 2.2) * 100)),
        gameOver: ms.gameOver
      });

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [activeGame, submitScore]);

  // Game 2: Magic Heart Shooter 60fps Canvas Loop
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

      const canvas = shooterCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.save();
        if (state.shakeTimer > 0) {
          ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
        }
        const grad = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
        grad.addColorStop(0, state.feverTimer > 0 ? '#FFE8C7' : '#FCE7F3');
        grad.addColorStop(1, '#FFF9F0');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

        // Twinkling ribbons/sparkles
        ctx.fillStyle = 'rgba(244, 114, 182, 0.35)';
        for (let i = 0; i < 12; i += 1) {
          const sx = (i * 43 + 17) % GAME_WIDTH;
          const sy = (i * 71 + now * 0.04) % GAME_HEIGHT;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Power-ups
        for (const pu of state.powerUps) {
          ctx.fillStyle =
            pu.kind === 'heal' ? '#FF85A9' : pu.kind === 'fever' ? '#FFE082' : '#C4B5FD';
          ctx.beginPath();
          ctx.arc(pu.x, pu.y, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#4A3B32';
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(pu.kind === 'heal' ? '💖' : pu.kind === 'fever' ? '👑' : '🎀', pu.x, pu.y);
        }

        // Player heart bullets
        for (const b of state.bullets) {
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Enemy bullets (dodging stakes!)
        for (const eb of state.enemyBullets) {
          ctx.fillStyle = eb.color;
          ctx.beginPath();
          ctx.arc(eb.x, eb.y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        }

        // Enemies
        for (const e of state.enemies) {
          ctx.fillStyle =
            e.kind === 'boss' ? '#C9B6F2' : e.kind === 'cloud' ? '#FDBA74' : '#FF9EBB';
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();

          ctx.fillStyle = '#4A3B32';
          ctx.font = `bold ${e.kind === 'boss' ? 11 : 10}px sans-serif`;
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
          ctx.fillStyle = state.feverTimer > 0 ? '#FFE082' : '#FF85A9';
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
          ctx.fillText('♥', state.playerX, state.playerY + 1);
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

  // Game 3: Lucky Smash 50ms loop
  useEffect(() => {
    if (activeGame !== 'mole') return;
    const id = window.setInterval(() => {
      const ms = moleRef.current;
      stepMoleState(ms, 0.05);
      if (ms.gameOver && !submittedMapRef.current.mole) {
        void submitScore('mole', ms.score, ms.maxCombo, ms.hits);
      }
      setMoleTick((n) => n + 1);
    }, 50);
    return () => window.clearInterval(id);
  }, [activeGame, submitScore]);

  const mole = moleRef.current;
  void moleTick;

  const currentStats =
    activeGame === 'merge'
      ? {
          score: mergeHud.score,
          combo: mergeHud.combo,
          maxCombo: mergeHud.maxCombo,
          clears: mergeHud.merges,
          gameOver: mergeHud.gameOver
        }
      : activeGame === 'shooter'
        ? {
            score: shooterHud.score,
            combo: shooterHud.combo,
            maxCombo: shooterHud.maxCombo,
            clears: shooterHud.enemiesDefeated,
            gameOver: shooterHud.gameOver
          }
        : {
            score: mole.score,
            combo: mole.combo,
            maxCombo: mole.maxCombo,
            clears: mole.hits,
            gameOver: mole.gameOver
          };

  const tierInfo = getArcadeTier(currentStats.score);
  const topScore = leaderboard[0]?.score ?? 0;
  const pointsToBeatFirst = topScore > currentStats.score ? topScore - currentStats.score : 0;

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
            {activeGame === 'merge' ? (
              <div key="merge-stage" className="relative">
                <canvas
                  ref={mergeCanvasRef}
                  width={GAME_WIDTH}
                  height={GAME_HEIGHT}
                  onPointerMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setMergeCursor(mergeRef.current, ((e.clientX - rect.left) / rect.width) * GAME_WIDTH);
                  }}
                  onPointerDown={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    setMergeCursor(mergeRef.current, ((e.clientX - rect.left) / rect.width) * GAME_WIDTH);
                    if (dropMergePiece(mergeRef.current)) {
                      arcadeAudio.hit();
                    }
                  }}
                  className="block w-full cursor-pointer bg-[#FFF1F6]"
                />
                <div className="pointer-events-none absolute inset-x-3 top-2.5 flex items-center justify-between text-xs font-extrabold">
                  <div className="flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[#4A3B32] shadow-xs">
                    <span>점수 {mergeHud.score.toLocaleString()}</span>
                    {mergeHud.combo > 1 && (
                      <span className="rounded-full bg-[#FFE59E] px-2 text-[#8A5A00]">
                        {mergeHud.combo}연쇄!
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1 text-[#4A3B32] shadow-xs">
                    <span className="text-[11px] text-[#8D7366]">다음</span>
                    <span className="text-base">{MERGE_TIERS[mergeHud.nextLevel]?.emoji ?? '🍓'}</span>
                  </div>
                </div>
                {mergeHud.dangerRatio > 15 && (
                  <div className="pointer-events-none absolute inset-x-0 top-12 text-center">
                    <span className="rounded-full bg-rose-500 px-3 py-0.5 text-[11px] font-black text-white shadow">
                      ⚠️ 위험선 초과! ({mergeHud.dangerRatio}%)
                    </span>
                  </div>
                )}
              </div>
            ) : activeGame === 'shooter' ? (
              <div key="shooter-stage" className="relative">
                <canvas
                  ref={shooterCanvasRef}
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
                  className="block w-full cursor-crosshair bg-[#FCE7F3]"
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
                      <Zap className="h-3.5 w-3.5" /> 하트 피버! 점수 2배 + 3줄 발사
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div
                key="mole-stage"
                className="flex h-[520px] flex-col justify-between bg-gradient-to-b from-[#FFF1F6] to-[#FFFDF9] p-4"
              >
                <div className="flex items-center justify-between text-xs font-extrabold">
                  <div className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[#4A3B32] shadow-xs">
                    <span>점수 {mole.score.toLocaleString()}</span>
                    {mole.combo > 1 && (
                      <span className="rounded-full bg-[#FFE59E] px-2 text-[#8A5A00]">
                        {mole.combo}연속!
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-0.5 rounded-full bg-white px-2 py-1 shadow-xs">
                      {Array.from({ length: 3 }, (_, i) => (
                        <Heart
                          key={i}
                          className={`h-3.5 w-3.5 ${
                            i < mole.lives ? 'fill-[#FF85A9] text-[#FF85A9]' : 'text-[#E3D5CE]'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-1 rounded-full bg-[#FFEAF2] px-3 py-1 text-[#C95A82]">
                      <Timer className="h-3.5 w-3.5" />
                      <span>{mole.timeLeft.toFixed(1)}초</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 py-2">
                  {mole.holes.map((hole, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onPointerDown={() => {
                        const res = whackMoleHole(moleRef.current, idx);
                        if (res.hitKind === 'bomb' || res.missed) arcadeAudio.bonk(true);
                        else if (res.hitKind) arcadeAudio.pop(moleRef.current.combo);
                        setMoleTick((n) => n + 1);
                      }}
                      className={`relative flex h-28 cursor-pointer flex-col items-center justify-center rounded-3xl border-2 transition active:scale-95 ${
                        hole.active
                          ? hole.kind === 'golden'
                            ? 'border-[#FBBF24] bg-gradient-to-b from-[#FEF08A] to-[#FDE047] shadow-lg'
                            : hole.kind === 'time'
                              ? 'border-[#34D399] bg-gradient-to-b from-[#D1FAE5] to-[#6EE7B7] shadow-md'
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
                            {hole.kind === 'golden'
                              ? '💎'
                              : hole.kind === 'time'
                                ? '🍓'
                                : hole.kind === 'bomb'
                                  ? '💣'
                                  : '🧸'}
                          </span>
                          <span
                            className={`mt-1.5 rounded-full px-2 py-0.5 text-[11px] font-black ${
                              hole.kind === 'bomb'
                                ? 'bg-rose-500/85 text-white'
                                : 'bg-white/90 text-[#4A3B32]'
                            }`}
                          >
                            {hole.label}
                          </span>
                        </>
                      ) : (
                        <span className="text-xs font-bold text-[#B8A398]">
                          {hole.whackFlash > 0 ? '✨ 팡!' : '•••'}
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                <p className="text-center text-[11px] font-medium text-[#7A655B]">
                  🍓 시간추가 · 💎 고득점 보석 · 💣 폭탄 3회/빈칸 실수 주의!
                </p>
              </div>
            )}

            {currentStats.gameOver && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#4A3B32]/55 p-6 text-center backdrop-blur-xs">
                <div className="w-full max-w-xs rounded-3xl border-2 border-white bg-[#FFFDF9] p-5 shadow-xl">
                  <div className="text-3xl">{tierInfo.emoji}</div>
                  <p className="mt-1 text-xs font-black" style={{ color: tierInfo.color }}>
                    {tierInfo.label} 달성!
                  </p>
                  <h3 className="mt-1 text-lg font-extrabold text-[#4A3B32]">라운드 종료!</h3>
                  <p className="mt-1 text-xs text-[#7A655B]">
                    최종 점수 <strong className="text-[#FF85A9]">{currentStats.score.toLocaleString()}</strong> · 최대{' '}
                    {currentStats.maxCombo}콤보
                  </p>
                  {tierInfo.nextLabel && (
                    <p className="mt-2 rounded-xl bg-[#FFF0F6] px-2.5 py-1 text-[11px] font-bold text-[#C95A82]">
                      {tierInfo.nextLabel}까지 딱 {tierInfo.pointsToNext.toLocaleString()}점 남았어요!
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={restartActiveGame}
                    className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#FF9EBB] py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#FF85A9]"
                  >
                    <RotateCcw className="h-4 w-4" /> 기록 깨러 다시 한 판!
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Competitive Tier Ladder + Guide + Shared Leaderboard */}
          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              {/* Live Tier & 1st-Place Chase Card */}
              <div className="rounded-3xl border border-[#F5E4DA] bg-[#FFF8F4] p-4">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#4A3B32]">
                  <span className="inline-flex items-center gap-1" style={{ color: tierInfo.color }}>
                    <Crown className="h-4 w-4" /> 현재 등급: {tierInfo.emoji} {tierInfo.label}
                  </span>
                  <span className="text-[#E67E51]">
                    {tierInfo.nextLabel ? `다음까지 -${tierInfo.pointsToNext.toLocaleString()}점` : '최고 등급!'}
                  </span>
                </div>

                {activeGame === 'shooter' && (
                  <div className="mt-2.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#7A655B]">
                      <span className="inline-flex items-center gap-1 text-[#E67E51]">
                        <Flame className="h-3.5 w-3.5" /> 하트 피버 게이지
                      </span>
                      <span>{shooterHud.isFever ? 'FEVER 2배!' : `${shooterHud.feverGauge}%`}</span>
                    </div>
                    <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-white">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#FF9EBB] to-[#FFE082] transition-all"
                        style={{ width: `${shooterHud.isFever ? 100 : shooterHud.feverGauge}%` }}
                      />
                    </div>
                  </div>
                )}

                {activeGame === 'merge' && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-1 rounded-2xl bg-white/90 px-2.5 py-2 text-xs">
                    <span className="mr-1 text-[10px] font-bold text-[#8D7366]">진화:</span>
                    {MERGE_TIERS.map((t) => (
                      <span
                        key={t.level}
                        className={`rounded-lg px-1 ${
                          mergeHud.highestLevel >= t.level ? 'bg-[#FFEAF2] opacity-100' : 'opacity-45'
                        }`}
                        title={t.name}
                      >
                        {t.emoji}
                      </span>
                    ))}
                  </div>
                )}

                {topScore > 0 && (
                  <p className="mt-2 text-[11px] font-bold text-[#C95A82]">
                    {pointsToBeatFirst > 0
                      ? `🔥 명예의 전당 1위 역전까지 ${pointsToBeatFirst.toLocaleString()}점!`
                      : '👑 현재 명예의 전당 1위 기록 돌파 중!!'}
                  </p>
                )}
              </div>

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
                    <p className="text-xs text-[#9A8174]">첫 1등 왕관을 차지해 보세요!</p>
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
