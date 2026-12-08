import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Dices,
  Eye,
  Gamepad2,
  MessageCircle,
  Mic,
  MicOff,
  Palette,
  Send,
  Share2,
  Sparkles,
  Tv,
  UserCheck,
  X
} from 'lucide-react';
import { MetaverseCanvas, type CameraMode } from './components/three/MetaverseCanvas';
import type { AvatarProfile } from './components/three/PastelAvatar';
import { SpaceModal } from './components/hud/SpaceModal';
import { AvatarCustomizerModal } from './components/hud/AvatarCustomizerModal';
import { VirtualJoystick } from './components/hud/VirtualJoystick';
import {
  PlazaActivitiesModal,
  type ActivityTab
} from './components/hud/PlazaActivitiesModal';
import { ZONES, type ZoneConfig } from './world/zones';
import {
  apiRequest,
  getStoredAvatarProfile,
  getUserId,
  saveStoredAvatarProfile
} from './lib/api';
import { useTownMultiplayer } from './lib/useTownMultiplayer';

export function App() {
  const [profile, setProfile] = useState<AvatarProfile>(() => getStoredAvatarProfile());
  const multiplayer = useTownMultiplayer(profile);

  const [nearZone, setNearZone] = useState<ZoneConfig | null>(null);
  const [openZone, setOpenZone] = useState<ZoneConfig | null>(null);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [activityModalTab, setActivityModalTab] = useState<ActivityTab | null>(null);
  const [isPlayMenuOpen, setIsPlayMenuOpen] = useState(false);
  const [targetOverride, setTargetOverride] = useState<[number, number] | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('follow');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [quickChat, setQuickChat] = useState('');
  const [copiedToast, setCopiedToast] = useState(false);

  const joystickRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isAnyModalOpen = Boolean(openZone || isAvatarModalOpen || activityModalTab);

  const updateStatusBadge = useCallback((badge: string) => {
    setProfile((prev) => {
      if (prev.statusBadge === badge) return prev;
      const next = { ...prev, statusBadge: badge };
      saveStoredAvatarProfile(next);
      return next;
    });
  }, []);

  const handleSaveAvatar = useCallback((next: AvatarProfile) => {
    setProfile(next);
    saveStoredAvatarProfile(next);
    void apiRequest('/api/profile', {
      method: 'POST',
      body: JSON.stringify({
        userId: getUserId(),
        nickname: next.nickname,
        avatarColor: next.color,
        accessory: next.accessory
      })
    }).catch(() => {
      // Offline mode keeps localStorage profile
    });
  }, []);

  const clearTargetOverride = useCallback(() => {
    setTargetOverride(null);
  }, []);

  const handleCopyShare = async () => {
    try {
      const url = `${window.location.origin}/?room=${encodeURIComponent(multiplayer.roomCode)}`;
      await navigator.clipboard.writeText(url);
      setCopiedToast(true);
      window.setTimeout(() => setCopiedToast(false), 2000);
    } catch {
      // ignore clipboard restrictions
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.code === 'Escape') {
          (e.target as HTMLElement).blur();
        }
        return;
      }
      if (e.code === 'KeyE' && nearZone && !isAnyModalOpen) {
        setOpenZone(nearZone);
      } else if (e.code === 'Escape') {
        setOpenZone(null);
        setIsAvatarModalOpen(false);
        setActivityModalTab(null);
        setIsChatOpen(false);
        setIsPlayMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nearZone, isAnyModalOpen]);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#0B1026]">
      {/* Compact Cozy Real Modern City Sky-Island */}
      <MetaverseCanvas
        profile={profile}
        selfId={multiplayer.selfId}
        remotePlayers={multiplayer.remotePlayers}
        bubbles={multiplayer.bubbles}
        emojis={multiplayer.emojis}
        drink={multiplayer.drink}
        voiceActive={multiplayer.micOn}
        joystickRef={joystickRef}
        cameraMode={cameraMode}
        oxQuestion={multiplayer.oxQuestion}
        sharedVideoId={multiplayer.sharedVideoId}
        onOpenSharedScreen={() => setActivityModalTab('screen')}
        onOxPadSelect={(choice) => {
          multiplayer.voteOx(choice);
          setActivityModalTab('ox');
        }}
        onMoveSync={multiplayer.sendMove}
        targetOverride={targetOverride}
        onClearTargetOverride={clearTargetOverride}
        nearZone={nearZone}
        onNearZoneChange={setNearZone}
        onOpenZone={setOpenZone}
        isModalOpen={isAnyModalOpen}
      />

      {/* Clean Minimal Top HUD */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-2 p-2.5 sm:p-4">
        <div className="flex items-center justify-between gap-1.5">
          {/* Brand + Live Dot */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/20 bg-slate-950/70 px-2.5 py-1.5 text-white shadow-lg backdrop-blur-md sm:px-3">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span className="text-[11px] font-bold tracking-tight sm:text-sm">MellowTown</span>
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-slate-200 sm:px-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {multiplayer.connected ? `${multiplayer.remotePlayers.length + 1}명` : '1명'}
            </span>
          </div>

          {/* Right Controls: Proximity Mic, View Toggle, Share, Profile */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={() => void multiplayer.toggleMic()}
              aria-label="근접 음성 토글"
              className={`flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border px-2 py-1.5 text-[11px] font-semibold shadow-lg backdrop-blur-md transition sm:px-2.5 ${
                multiplayer.micOn
                  ? 'border-emerald-400/70 bg-emerald-500/90 text-white'
                  : 'border-white/20 bg-slate-950/70 text-slate-200 hover:bg-slate-800/80'
              }`}
            >
              {multiplayer.micOn ? (
                <Mic className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <MicOff className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">{multiplayer.micOn ? '근접음성 ON' : '음성'}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setCameraMode((prev) => (prev === 'follow' ? 'overview' : 'follow'))
              }
              className="flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-slate-950/70 px-2 py-1.5 text-[11px] font-semibold text-white shadow-lg backdrop-blur-md transition hover:bg-slate-800/80 sm:px-3"
            >
              {cameraMode === 'follow' ? (
                <>
                  <Eye className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                  <span className="hidden sm:inline">전체뷰</span>
                  <span className="sm:hidden">전체</span>
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                  <span className="hidden sm:inline">추적뷰</span>
                  <span className="sm:hidden">추적</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleCopyShare()}
              aria-label="친구 초대"
              className="flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-white/20 bg-slate-950/70 px-2 py-1.5 text-[11px] font-semibold text-white shadow-lg backdrop-blur-md transition hover:bg-slate-800/80 sm:px-2.5"
            >
              <Share2 className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              {copiedToast && <span>복사됨</span>}
            </button>

            <button
              type="button"
              onClick={() => setIsAvatarModalOpen(true)}
              className="flex shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-slate-900 shadow-lg transition hover:bg-rose-50 sm:px-3"
            >
              <Palette className="h-3.5 w-3.5 shrink-0 text-rose-400" />
              <span>프로필</span>
            </button>
          </div>
        </div>

        {/* Sleek Horizontal Space Quick-Warp Bar */}
        <nav className="no-scrollbar pointer-events-auto flex items-center gap-1.5 overflow-x-auto sm:justify-center">
          {ZONES.map((zone) => {
            const isNear = nearZone?.id === zone.id;
            return (
              <button
                key={zone.id}
                type="button"
                onClick={() => {
                  setCameraMode('follow');
                  setTargetOverride(zone.interactionPoint);
                  updateStatusBadge(zone.statusBadge);
                }}
                className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold shadow-md backdrop-blur-md transition ${
                  isNear
                    ? 'border-amber-300 bg-rose-400 text-white'
                    : 'border-white/15 bg-slate-950/60 text-slate-100 hover:bg-slate-800/80'
                }`}
              >
                {zone.emoji} {zone.name.split(' ').pop()}
              </button>
            );
          })}
        </nav>

        {/* Active OX Quiz Banner (when running) */}
        {multiplayer.oxQuestion && !isAnyModalOpen && (
          <div className="pointer-events-auto mx-auto flex items-center gap-2 rounded-full border border-emerald-400/40 bg-slate-950/80 px-3.5 py-1 text-[11px] font-semibold text-emerald-200 shadow-lg backdrop-blur-md">
            <span>⭕❌ {multiplayer.oxQuestion}</span>
            <button
              type="button"
              onClick={() => setActivityModalTab('ox')}
              className="cursor-pointer rounded-full bg-emerald-500/80 px-2 py-0.5 text-[10px] font-bold text-white"
            >
              투표
            </button>
          </div>
        )}
      </header>

      {/* Bottom-Left: Compact Virtual Thumbstick */}
      {!isAnyModalOpen && (
        <div className="pointer-events-none fixed bottom-4 left-4 z-30 flex flex-col items-start gap-1.5">
          <div className="pointer-events-auto">
            <VirtualJoystick
              onChange={(vec) => {
                joystickRef.current = vec;
              }}
            />
          </div>
          <span className="hidden rounded-full bg-slate-950/55 px-2.5 py-0.5 text-[10px] font-medium text-slate-300 backdrop-blur-md md:inline-block">
            WASD/조이스틱 이동 · 드래그 회전 · 휠 확대/축소
          </span>
        </div>
      )}

      {/* Bottom-Center: Floating Enter Zone Button */}
      <AnimatePresence>
        {nearZone && !isAnyModalOpen && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.92 }}
            className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4"
          >
            <button
              type="button"
              onClick={() => setOpenZone(nearZone)}
              className="pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full border border-white/60 bg-gradient-to-r from-rose-400 to-pink-500 px-5 py-2.5 text-xs font-bold text-white shadow-xl transition active:scale-95 sm:text-sm"
            >
              <span>{nearZone.emoji}</span>
              <span>{nearZone.name} 입장</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom-Right: Activities (Screen/Dice/OX/Doodle) + Quick Chat */}
      {!isAnyModalOpen && (
        <div className="pointer-events-none fixed right-4 bottom-4 z-30 flex flex-col items-end gap-2">
          <AnimatePresence>
            {isPlayMenuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.94 }}
                className="pointer-events-auto flex flex-col gap-1.5 rounded-2xl border border-white/20 bg-slate-950/85 p-2 text-xs font-semibold text-white shadow-2xl backdrop-blur-md"
              >
                <button
                  type="button"
                  onClick={() => {
                    multiplayer.rollDice();
                    setIsPlayMenuOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 hover:bg-white/10"
                >
                  <Dices className="h-4 w-4 text-amber-300" /> 주사위 굴리기
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivityModalTab('screen');
                    setIsPlayMenuOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 hover:bg-white/10"
                >
                  <Tv className="h-4 w-4 text-sky-300" /> 공유 스크린 (유튜브)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivityModalTab('ox');
                    setIsPlayMenuOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 hover:bg-white/10"
                >
                  <span className="text-sm">⭕</span> OX 퀴즈
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivityModalTab('doodle');
                    setIsPlayMenuOpen(false);
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-1.5 hover:bg-white/10"
                >
                  <Palette className="h-4 w-4 text-rose-300" /> 같이 낙서하기
                </button>
              </motion.div>
            )}

            {isChatOpen && (
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="pointer-events-auto w-72 rounded-3xl border border-white/25 bg-slate-950/88 p-3 text-white shadow-2xl backdrop-blur-md"
              >
                <div className="flex items-center justify-between pb-2">
                  <span className="text-xs font-bold text-amber-200">빠른 수다 & 감정표현</span>
                  <button
                    type="button"
                    onClick={() => setIsChatOpen(false)}
                    className="cursor-pointer rounded-full p-1 text-slate-300 hover:bg-white/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mb-2 flex justify-between gap-1">
                  {['❤️', '✨', '👏', '💃', '☕'].map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => multiplayer.sendEmoji(em)}
                      className="flex-1 cursor-pointer rounded-2xl bg-white/10 py-1.5 text-base transition hover:bg-white/20 active:scale-90"
                    >
                      {em}
                    </button>
                  ))}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!quickChat.trim()) return;
                    multiplayer.sendChat(quickChat);
                    setQuickChat('');
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={quickChat}
                    onChange={(e) => setQuickChat(e.target.value)}
                    placeholder="말풍선 띄우기..."
                    className="min-w-0 flex-1 rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder-slate-400 outline-none focus:border-rose-300"
                  />
                  <button
                    type="submit"
                    aria-label="보내기"
                    className="cursor-pointer rounded-2xl bg-rose-400 px-3 text-white hover:bg-rose-500"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsPlayMenuOpen((prev) => !prev);
                setIsChatOpen(false);
              }}
              aria-label="놀거리 열기"
              className="flex h-11 cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-slate-950/80 px-3.5 text-xs font-bold text-white shadow-xl backdrop-blur-md transition hover:bg-slate-800 active:scale-95"
            >
              <Gamepad2 className="h-4 w-4 text-amber-300" />
              <span>놀거리</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsChatOpen((prev) => !prev);
                setIsPlayMenuOpen(false);
              }}
              aria-label="수다 열기"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/60 bg-rose-400 text-white shadow-xl transition hover:bg-rose-500 active:scale-90"
            >
              <MessageCircle className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      {/* Space Feature Modal */}
      {openZone && (
        <SpaceModal
          zone={openZone}
          nickname={profile.nickname}
          multiplayer={multiplayer}
          onStatusChange={updateStatusBadge}
          onClose={() => setOpenZone(null)}
        />
      )}

      {/* Shared Plaza Activities Modal (Screen / OX / Doodle) */}
      {activityModalTab && (
        <PlazaActivitiesModal
          initialTab={activityModalTab}
          selfNickname={profile.nickname}
          remotePlayers={multiplayer.remotePlayers}
          sharedVideoId={multiplayer.sharedVideoId}
          oxQuestion={multiplayer.oxQuestion}
          selfOxVote={multiplayer.selfOxVote}
          doodleStrokes={multiplayer.doodleStrokes}
          onSetSharedVideo={multiplayer.setSharedVideo}
          onStartOxQuiz={multiplayer.startOxQuiz}
          onVoteOx={multiplayer.voteOx}
          onSendStroke={multiplayer.sendDoodleStroke}
          onClearBoard={multiplayer.clearDoodleBoard}
          onClose={() => setActivityModalTab(null)}
        />
      )}

      {/* Avatar Customizer Modal */}
      {isAvatarModalOpen && (
        <AvatarCustomizerModal
          profile={profile}
          onSave={handleSaveAvatar}
          onClose={() => setIsAvatarModalOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
