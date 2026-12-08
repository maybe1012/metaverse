import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Heart, RotateCcw, Trophy, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { apiRequest, getUserId } from '../../lib/api';
import {
  createInitialShooterState,
  GAME_HEIGHT,
  GAME_WIDTH,
  stepShooterState,
  type ShooterState
} from '../../games/pastelShooter';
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
  onClose: () => void;
  onStatusChange: (badge: string) => void;
}

const LOCAL_ARCADE_KEY = 'mellowtown:arcadeLeaderboard';

export function ArcadeModal({ nickname, onClose, onStatusChange }: ArcadeModalProps) {
  const userId = useMemo(() => getUserId(), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<ShooterState>(createInitialShooterState());
  const keysRef = useRef<Set<string>>(new Set());
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const submittedRef = useRef(false);

  const [autoFire, setAutoFire] = useState(true);
  const [muted, setMuted] = useState(false);
  const [hud, setHud] = useState({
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
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isOffline, setIsOffline] = useState(false);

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
    async (finalState: ShooterState) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      try {
        await apiRequest('/api/arcade/scores', {
          method: 'POST',
          body: JSON.stringify({
            userId,
            nickname,
            score: finalState.score,
            maxCombo: finalState.maxCombo,
            enemiesDefeated: finalState.enemiesDefeated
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
              score: finalState.score,
              maxCombo: finalState.maxCombo,
              enemiesDefeated: finalState.enemiesDefeated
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
    onStatusChange('🎮 슈팅 중');
    void loadLeaderboard();
  }, [loadLeaderboard, onStatusChange]);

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

  const restartGame = () => {
    stateRef.current = createInitialShooterState();
    submittedRef.current = false;
    pointerRef.current = null;
    setHud({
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
  };

  useEffect(() => {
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

      if (state.gameOver && !submittedRef.current) {
        void submitScore(state);
      }

      // Draw Canvas
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        ctx.save();
        if (state.shakeTimer > 0) {
          ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
        }

        // Cozy Pastel Sky Background
        const grad = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT);
        grad.addColorStop(0, state.feverTimer > 0 ? '#FFE8C7' : '#FFF0F6');
        grad.addColorStop(1, '#FFF9F0');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

        // Soft decorative stars
        ctx.fillStyle = 'rgba(255, 183, 206, 0.35)';
        for (let i = 0; i < 12; i += 1) {
          const sx = (i * 43 + 17) % GAME_WIDTH;
          const sy = ((i * 71 + now * 0.04) % GAME_HEIGHT);
          ctx.beginPath();
          ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Power-ups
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

        // Bullets
        for (const b of state.bullets) {
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Enemies (Stress Mobs)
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

        // Particles
        for (const pt of state.particles) {
          ctx.globalAlpha = Math.max(0, pt.life * 2);
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Player Cute Ship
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

      setHud({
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
  }, [autoFire, submitScore]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#4A3B32]/30 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border-2 border-white bg-[#FFFDF9]/95 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#FCE4D8] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF0E6] text-2xl">
              🎮
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-extrabold text-[#4A3B32]">베리 파스텔 오락실</h2>
                <span className="rounded-full bg-[#FFF0E6] px-2.5 py-0.5 text-[11px] font-bold text-[#D96B43]">
                  Wave {hud.wave}
                </span>
              </div>
              <p className="text-xs text-[#7A655B]">
                몰려오는 야근·버그·피로를 별빛 탄환으로 시원하게 날려버리세요!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoFire((prev) => !prev)}
              className={`cursor-pointer rounded-2xl px-3 py-1.5 text-xs font-bold ${
                autoFire ? 'bg-[#9BE3C8] text-[#215944]' : 'bg-[#F5EAE3] text-[#6B574C]'
              }`}
            >
              자동발사 {autoFire ? 'ON' : 'OFF'}
            </button>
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

        <div className="mt-5 grid gap-5 lg:grid-cols-[auto_1fr]">
          {/* Game Canvas */}
          <div className="relative mx-auto overflow-hidden rounded-3xl border-4 border-[#FFE0CC] shadow-lg">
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
              className="block max-w-full cursor-crosshair bg-[#FFF0F6]"
            />

            {/* Top HUD inside canvas */}
            <div className="pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between text-xs font-extrabold">
              <div className="flex items-center gap-1 rounded-full bg-white/90 px-3 py-1 text-[#4A3B32] shadow-xs">
                <span>점수 {hud.score.toLocaleString()}</span>
                {hud.combo > 1 && (
                  <span className="ml-1 rounded-full bg-[#FFE59E] px-1.5 text-[#8A5A00]">
                    {hud.combo} COMBO
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 shadow-xs">
                {Array.from({ length: 3 }, (_, i) => (
                  <Heart
                    key={i}
                    className={`h-3.5 w-3.5 ${
                      i < hud.hp ? 'fill-[#FF85A9] text-[#FF85A9]' : 'text-[#E3D5CE]'
                    }`}
                  />
                ))}
              </div>
            </div>

            {hud.isFever && (
              <div className="pointer-events-none absolute inset-x-0 top-12 text-center">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FFE082] px-3 py-1 text-xs font-black text-[#6B4800] shadow-sm">
                  <Zap className="h-3.5 w-3.5" /> FEVER TIME! 점수 2배 + 3방향 발사
                </span>
              </div>
            )}

            {hud.gameOver && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#4A3B32]/55 p-6 text-center backdrop-blur-xs">
                <div className="w-full max-w-xs rounded-3xl border-2 border-white bg-[#FFFDF9] p-5 shadow-xl">
                  <div className="text-2xl">🎉</div>
                  <h3 className="mt-1 text-lg font-extrabold text-[#4A3B32]">스트레스 해소 완료!</h3>
                  <p className="mt-1 text-xs text-[#7A655B]">
                    최종 점수 <strong className="text-[#FF85A9]">{hud.score.toLocaleString()}</strong> · 최대{' '}
                    {hud.maxCombo}콤보 · 격파 {hud.enemiesDefeated}개
                  </p>
                  <button
                    type="button"
                    onClick={restartGame}
                    className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-2xl bg-[#FF9EBB] py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#FF85A9]"
                  >
                    <RotateCcw className="h-4 w-4" /> 다시 한 판!
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Fever bar + Controls + Leaderboard */}
          <div className="flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="rounded-3xl border border-[#F5E4DA] bg-[#FFF8F4] p-4">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#4A3B32]">
                  <span className="inline-flex items-center gap-1 text-[#E67E51]">
                    <Flame className="h-4 w-4" /> 피버 게이지
                  </span>
                  <span>{hud.isFever ? 'FEVER!' : `${hud.feverGauge}%`}</span>
                </div>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-white">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FF9EBB] to-[#FFE082] transition-all"
                    style={{ width: `${hud.isFever ? 100 : hud.feverGauge}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] text-[#7A655B]">
                  조작: <strong>마우스 이동</strong> 또는 <strong>WASD/방향키</strong> (수동 시 스페이스 발사)
                </p>
              </div>

              <div className="rounded-3xl border border-[#F5E4DA] bg-white p-4">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#4A3B32]">
                    <Trophy className="h-4 w-4 text-[#F5B041]" /> 명예의 전당 TOP 8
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
              onClick={restartGame}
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
