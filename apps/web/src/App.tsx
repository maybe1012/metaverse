import { useCallback, useEffect, useState } from 'react';
import { Palette, Sparkles, Compass } from 'lucide-react';
import { MetaverseCanvas } from './components/three/MetaverseCanvas';
import type { AvatarProfile } from './components/three/PastelAvatar';
import { SpaceModal } from './components/hud/SpaceModal';
import { AvatarCustomizerModal } from './components/hud/AvatarCustomizerModal';
import { ZONES, type ZoneConfig } from './world/zones';

export function App() {
  const [profile, setProfile] = useState<AvatarProfile>({
    nickname: '멜로우',
    color: '#FF9EBB',
    accessory: 'ribbon',
    statusBadge: '🌸 산책 중'
  });

  const [nearZone, setNearZone] = useState<ZoneConfig | null>(null);
  const [openZone, setOpenZone] = useState<ZoneConfig | null>(null);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [targetOverride, setTargetOverride] = useState<[number, number] | null>(null);

  const clearTargetOverride = useCallback(() => {
    setTargetOverride(null);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
            <p className="text-[11px] font-medium text-[#8C7468]">나만의 파스텔 힐링 메타버스</p>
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

      {/* Space Feature Preview Modal */}
      {openZone && <SpaceModal zone={openZone} onClose={() => setOpenZone(null)} />}

      {/* Avatar Customizer Modal */}
      {isAvatarModalOpen && (
        <AvatarCustomizerModal
          profile={profile}
          onSave={(next) => setProfile(next)}
          onClose={() => setIsAvatarModalOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
