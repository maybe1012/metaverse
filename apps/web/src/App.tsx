import { useCallback, useEffect, useState } from 'react';
import { Palette, Sparkles, Compass, Send, Users } from 'lucide-react';
import { MetaverseCanvas } from './components/three/MetaverseCanvas';
import type { AvatarProfile } from './components/three/PastelAvatar';
import { SpaceModal } from './components/hud/SpaceModal';
import { AvatarCustomizerModal } from './components/hud/AvatarCustomizerModal';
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
  const [quickChat, setQuickChat] = useState('');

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
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nearZone, openZone, isAvatarModalOpen]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#FFEAF2]">
      {/* 3D Pastel Metaverse World */}
      <MetaverseCanvas
        profile={profile}
        selfId={multiplayer.selfId}
        remotePlayers={multiplayer.remotePlayers}
        bubbles={multiplayer.bubbles}
        emojis={multiplayer.emojis}
        drink={multiplayer.drink}
        voiceActive={multiplayer.micOn}
        onMoveSync={multiplayer.sendMove}
        targetOverride={targetOverride}
        onClearTargetOverride={clearTargetOverride}
        nearZone={nearZone}
        onNearZoneChange={setNearZone}
        onOpenZone={setOpenZone}
        isModalOpen={Boolean(openZone || isAvatarModalOpen)}
      />

      {/* Top Cozy Header */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-3xl border border-white/90 bg-white/85 px-4 py-2 shadow-md backdrop-blur-md">
          <Sparkles className="h-5 w-5 text-[#FF85A9]" />
          <div>
            <h1 className="text-sm font-extrabold tracking-tight text-[#4A3B32]">MellowTown</h1>
            <p className="text-[11px] font-medium text-[#8C7468]">
              {multiplayer.connected
                ? `실시간 광장 · ${multiplayer.remotePlayers.length + 1}명 접속`
                : '나만의 파스텔 힐링 메타버스'}
            </p>
          </div>
        </div>

        {/* Quick Warp Chips for 5 Spaces */}
        <nav className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-3xl border border-white/90 bg-white/80 p-1.5 shadow-md backdrop-blur-md">
          <span className="hidden items-center gap-1 px-2 text-[11px] font-bold text-[#8C7468] sm:inline-flex">
            <Compass className="h-3.5 w-3.5 text-[#FF85A9]" /> 바로 이동
          </span>
          {ZONES.map((zone) => (
            <button
              key={zone.id}
              type="button"
              onClick={() => {
                setTargetOverride(zone.interactionPoint);
                setProfile((prev) => ({ ...prev, statusBadge: zone.statusBadge }));
              }}
              className="cursor-pointer rounded-2xl px-3 py-1.5 text-xs font-bold text-[#4A3B32] transition hover:scale-105 hover:bg-[#FFEAF2]"
            >
              {zone.emoji} {zone.name.split(' ').pop()}
            </button>
          ))}
        </nav>

        {/* Avatar Customize Trigger */}
        <button
          type="button"
          onClick={() => setIsAvatarModalOpen(true)}
          className="pointer-events-auto flex cursor-pointer items-center gap-2 rounded-3xl border border-white/90 bg-white/90 px-4 py-2 text-xs font-bold text-[#4A3B32] shadow-md backdrop-blur-md transition hover:bg-[#FFEAF2]"
        >
          <Palette className="h-4 w-4 text-[#FF85A9]" />
          아바타 꾸미기
        </button>
      </header>

      {/* Bottom Controls & Interaction Prompt */}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-20 flex flex-col items-center gap-2.5 px-4">
        {nearZone && !openZone && (
          <button
            type="button"
            onClick={() => setOpenZone(nearZone)}
            className="pointer-events-auto animate-float-slow flex cursor-pointer items-center gap-2 rounded-full border-2 border-white bg-[#FF9EBB] px-5 py-2.5 text-sm font-extrabold text-white shadow-lg transition hover:bg-[#FF85A9]"
          >
            <span>{nearZone.emoji}</span>
            <span>[E] {nearZone.name} 들어가기</span>
          </button>
        )}

        <div className="rounded-full border border-white/80 bg-white/80 px-4 py-1.5 text-[11px] font-semibold text-[#6B574C] shadow-sm backdrop-blur-md">
          이동: <kbd className="rounded bg-[#FFEAF2] px-1.5 py-0.5 font-bold">WASD</kbd> / 방향키 또는 바닥 클릭 · 건물 앞{' '}
          <kbd className="rounded bg-[#FFEAF2] px-1.5 py-0.5 font-bold">E</kbd> 키로 입장
        </div>
      </div>

      {/* Floating Quick Plaza Chat & Emoji Bar */}
      {!openZone && !isAvatarModalOpen && (
        <div className="pointer-events-auto fixed bottom-5 left-4 z-20 hidden w-72 flex-col gap-1.5 rounded-3xl border border-white/90 bg-white/85 p-3 shadow-md backdrop-blur-md md:flex">
          <div className="flex items-center justify-between text-[11px] font-bold text-[#7A655B]">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-[#FF85A9]" /> 광장 빠른 수다
            </span>
            <div className="flex gap-1">
              {['❤️', '✨', '👏', '💃'].map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => multiplayer.sendEmoji(em)}
                  className="cursor-pointer rounded-full px-1 transition hover:scale-125"
                >
                  {em}
                </button>
              ))}
            </div>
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
              className="min-w-0 flex-1 rounded-2xl border border-[#F3E2D8] bg-[#FFFDF9] px-3 py-1.5 text-xs text-[#4A3B32] outline-none focus:border-[#FF9EBB]"
            />
            <button
              type="submit"
              aria-label="보내기"
              className="cursor-pointer rounded-2xl bg-[#FF9EBB] px-2.5 text-white hover:bg-[#FF85A9]"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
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
