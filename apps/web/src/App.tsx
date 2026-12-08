import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Eye,
  MessageCircle,
  Palette,
  Send,
  Share2,
  Sparkles,
  UserCheck,
  X
} from 'lucide-react';
import { MetaverseCanvas, type CameraMode } from './components/three/MetaverseCanvas';
import type { AvatarProfile } from './components/three/PastelAvatar';
import { SpaceModal } from './components/hud/SpaceModal';
import { AvatarCustomizerModal } from './components/hud/AvatarCustomizerModal';
import { VirtualJoystick } from './components/hud/VirtualJoystick';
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
  const [targetOverride, setTargetOverride] = useState<[number, number] | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('follow');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [quickChat, setQuickChat] = useState('');
  const [copiedToast, setCopiedToast] = useState(false);

  const joystickRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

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
      if (e.code === 'KeyE' && nearZone && !openZone && !isAvatarModalOpen) {
        setOpenZone(nearZone);
      } else if (e.code === 'Escape') {
        setOpenZone(null);
        setIsAvatarModalOpen(false);
        setIsChatOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nearZone, openZone, isAvatarModalOpen]);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#130D2E]">
      {/* 3D Cosmic Floating Island Metaverse */}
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
        onMoveSync={multiplayer.sendMove}
        targetOverride={targetOverride}
        onClearTargetOverride={clearTargetOverride}
        nearZone={nearZone}
        onNearZoneChange={setNearZone}
        onOpenZone={setOpenZone}
        isModalOpen={Boolean(openZone || isAvatarModalOpen)}
      />

      {/* Mobile-First Top Glass HUD */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-col gap-2 p-3 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          {/* Brand + Live Count */}
          <div className="pointer-events-auto flex items-center gap-2 rounded-3xl border border-white/25 bg-[#1F1736]/75 px-3.5 py-2 text-white shadow-lg backdrop-blur-md">
            <Sparkles className="h-4 w-4 text-[#FFE082]" />
            <div>
              <h1 className="text-xs font-extrabold tracking-tight sm:text-sm">MellowTown</h1>
              <p className="text-[10px] font-medium text-[#D8CCF5]">
                {multiplayer.connected
                  ? `실시간 ${multiplayer.remotePlayers.length + 1}명`
                  : '우주 힐링 섬'}
              </p>
            </div>
          </div>

          {/* Right Controls: Camera View Toggle, Share, Avatar */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setCameraMode((prev) => (prev === 'follow' ? 'overview' : 'follow'))
              }
              className="flex cursor-pointer items-center gap-1.5 rounded-3xl border border-white/25 bg-[#1F1736]/75 px-3 py-2 text-[11px] font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-[#2F2352]"
            >
              {cameraMode === 'follow' ? (
                <>
                  <Eye className="h-3.5 w-3.5 text-[#9BE3C8]" />
                  <span className="hidden sm:inline">섬 전체보기</span>
                  <span className="sm:hidden">전체뷰</span>
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5 text-[#FF9EBB]" />
                  <span className="hidden sm:inline">내 아바타 추적</span>
                  <span className="sm:hidden">추적뷰</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleCopyShare()}
              aria-label="친구 초대"
              className="flex cursor-pointer items-center gap-1 rounded-3xl border border-white/25 bg-[#1F1736]/75 px-3 py-2 text-[11px] font-bold text-white shadow-lg backdrop-blur-md transition hover:bg-[#2F2352]"
            >
              <Share2 className="h-3.5 w-3.5 text-[#FFE082]" />
              <span className="hidden sm:inline">{copiedToast ? '복사됨!' : '초대'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsAvatarModalOpen(true)}
              className="flex cursor-pointer items-center gap-1.5 rounded-3xl border border-white/40 bg-white/95 px-3 py-2 text-[11px] font-extrabold text-[#4A3B32] shadow-lg transition hover:bg-[#FFEAF2]"
            >
              <Palette className="h-3.5 w-3.5 text-[#FF85A9]" />
              <span>꾸미기</span>
            </button>
          </div>
        </div>

        {/* Horizontal Scrollable Space Warp Strip (Mobile-Friendly!) */}
        <nav className="no-scrollbar pointer-events-auto flex items-center gap-1.5 overflow-x-auto pb-1 sm:justify-center">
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
                className={`shrink-0 cursor-pointer rounded-2xl border px-3 py-1.5 text-xs font-extrabold shadow-md backdrop-blur-md transition ${
                  isNear
                    ? 'border-[#FFE082] bg-[#FF9EBB] text-white'
                    : 'border-white/25 bg-[#1F1736]/70 text-[#FFFDF9] hover:bg-[#2E234E]'
                }`}
              >
                {zone.emoji} {zone.name.split(' ').pop()}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Bottom-Left: Mobile Virtual Thumbstick + Gesture Hint */}
      {!openZone && !isAvatarModalOpen && (
        <div className="pointer-events-none fixed bottom-4 left-3 z-20 flex flex-col items-start gap-2 sm:bottom-5 sm:left-5">
          <div className="pointer-events-auto">
            <VirtualJoystick
              onChange={(vec) => {
                joystickRef.current = vec;
              }}
            />
          </div>
          <div className="hidden rounded-full border border-white/20 bg-[#1F1736]/65 px-3 py-1 text-[10px] font-medium text-[#E8DDFC] backdrop-blur-md md:block">
            조이스틱/WASD 이동 · 드래그 회전 · 휠/핀치 확대·축소
          </div>
        </div>
      )}

      {/* Bottom-Center: Floating Enter Zone Button */}
      <AnimatePresence>
        {nearZone && !openZone && !isAvatarModalOpen && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.92 }}
            className="pointer-events-none fixed inset-x-0 bottom-6 z-20 flex justify-center px-4"
          >
            <button
              type="button"
              onClick={() => setOpenZone(nearZone)}
              className="pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full border-2 border-white bg-gradient-to-r from-[#FF9EBB] to-[#FF85A9] px-5 py-3 text-sm font-extrabold text-white shadow-xl transition active:scale-95"
            >
              <span>{nearZone.emoji}</span>
              <span>{nearZone.name} 들어가기</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom-Right: Quick Emoji & Chat Drawer Toggle */}
      {!openZone && !isAvatarModalOpen && (
        <div className="pointer-events-none fixed right-3 bottom-4 z-20 flex flex-col items-end gap-2 sm:right-5 sm:bottom-5">
          <AnimatePresence>
            {isChatOpen && (
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="pointer-events-auto w-72 rounded-3xl border border-white/30 bg-[#1F1736]/88 p-3 text-white shadow-2xl backdrop-blur-md"
              >
                <div className="flex items-center justify-between pb-2">
                  <span className="text-xs font-extrabold text-[#FFE082]">빠른 수다 & 감정표현</span>
                  <button
                    type="button"
                    onClick={() => setIsChatOpen(false)}
                    className="cursor-pointer rounded-full p-1 text-[#D8CCF5] hover:bg-white/10"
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
                    className="min-w-0 flex-1 rounded-2xl border border-white/20 bg-white/10 px-3 py-2 text-xs text-white placeholder-[#CFC2EE] outline-none focus:border-[#FF9EBB]"
                  />
                  <button
                    type="submit"
                    aria-label="보내기"
                    className="cursor-pointer rounded-2xl bg-[#FF9EBB] px-3 text-white hover:bg-[#FF85A9]"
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
              onClick={() => multiplayer.sendEmoji('❤️')}
              aria-label="하트 표현"
              className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-white/30 bg-[#1F1736]/75 text-xl shadow-xl backdrop-blur-md transition active:scale-90"
            >
              ❤️
            </button>
            <button
              type="button"
              onClick={() => setIsChatOpen((prev) => !prev)}
              aria-label="수다 열기"
              className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#FF9EBB] text-white shadow-xl transition hover:bg-[#FF85A9] active:scale-90"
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
