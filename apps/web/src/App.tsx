import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  BarChart3,
  ChevronDown,
  Dices,
  Eye,
  Gamepad2,
  Headphones,
  MessageCircle,
  Mic,
  MicOff,
  Palette,
  Pause,
  Play,
  Send,
  Share2,
  Sparkles,
  Tv,
  UserCheck,
  X,
  Volume2,
  VolumeX
} from 'lucide-react';
import {
  MetaverseCanvas,
  type CameraMode,
  type InteriorId
} from './components/three/MetaverseCanvas';
import type { AvatarProfile } from './components/three/PastelAvatar';
import { VirtualJoystick } from './components/hud/VirtualJoystick';
import type { ActivityTab } from './components/hud/PlazaActivitiesModal';
import { ZONES, type ZoneConfig } from './world/zones';
import {
  apiRequest,
  clearAuthSession,
  encodeAppearance,
  formatClock,
  getDeviceToken,
  getStoredAvatarProfile,
  getUserId,
  restoreDeviceSession,
  saveStoredAvatarProfile
} from './lib/api';
import { useTownMultiplayer } from './lib/useTownMultiplayer';
import { studyAmbience, type AmbiencePreset } from './games/studyAmbience';
import type { ArcadeGameId } from './games/stressGames';

const SpaceModal = lazy(() =>
  import('./components/hud/SpaceModal').then((m) => ({ default: m.SpaceModal }))
);
const PlazaActivitiesModal = lazy(() =>
  import('./components/hud/PlazaActivitiesModal').then((m) => ({ default: m.PlazaActivitiesModal }))
);
const AvatarCustomizerModal = lazy(() =>
  import('./components/hud/AvatarCustomizerModal').then((m) => ({
    default: m.AvatarCustomizerModal
  }))
);
const AuthOnboardingModal = lazy(() =>
  import('./components/hud/AuthOnboardingModal').then((m) => ({ default: m.AuthOnboardingModal }))
);

import { PlayerCardPanel } from './components/hud/PlayerCardPanel';

const PartyGamesModal = lazy(() =>
  import('./components/hud/PartyGamesModal').then((m) => ({ default: m.PartyGamesModal }))
);

const DOCK_SHORT_NAMES: Record<string, string> = {
  study: '스터디',
  cinema: '영화관',
  arcade: '오락실',
  cafe: '카페',
  karaoke: '노래방'
};

export function App() {
  const [profile, setProfile] = useState<AvatarProfile>(() => getStoredAvatarProfile());
  const [authStatus, setAuthStatus] = useState<'checking' | 'authenticated' | 'needs-auth'>(() =>
    getDeviceToken() ? 'checking' : 'needs-auth'
  );
  const multiplayer = useTownMultiplayer(profile);

  const [nearZone, setNearZone] = useState<ZoneConfig | null>(null);
  const [openZone, setOpenZone] = useState<ZoneConfig | null>(null);
  const [activeInterior, setActiveInterior] = useState<InteriorId>('plaza');
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [activityModalTab, setActivityModalTab] = useState<ActivityTab | null>(null);
  const [isPlayMenuOpen, setIsPlayMenuOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('follow');
  const [selectedArcadeGame, setSelectedArcadeGame] = useState<ArcadeGameId>('merge');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [quickChat, setQuickChat] = useState('');
  const [copiedToast, setCopiedToast] = useState(false);
  // Profile card + whisper thread of the avatar that was clicked
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedPlayerName, setSelectedPlayerName] = useState('');
  const [isPartyGamesOpen, setIsPartyGamesOpen] = useState(false);
  const [whisperNotice, setWhisperNotice] = useState<{ from: string; nickname: string; text: string } | null>(null);

  // Study Cafe interior timer & white noise ambience
  const [isStudying, setIsStudying] = useState(false);
  const [studyElapsed, setStudyElapsed] = useState(0);
  const [ambienceOn, setAmbienceOn] = useState(false);
  const [ambiencePreset, setAmbiencePreset] = useState<AmbiencePreset>('cafe');
  const [ambienceVolume, setAmbienceVolume] = useState(45);

  const joystickRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isAnyModalOpen = Boolean(
    openZone ||
      isAvatarModalOpen ||
      activityModalTab ||
      isPartyGamesOpen ||
      authStatus === 'needs-auth'
  );

  // Attempt silent device-token auto-reconnect on boot
  useEffect(() => {
    let active = true;
    if (!getDeviceToken()) {
      setAuthStatus('needs-auth');
      return;
    }
    void restoreDeviceSession().then((res) => {
      if (!active) return;
      if (res.authenticated && res.profile) {
        setProfile(res.profile);
        setAuthStatus('authenticated');
      } else {
        clearAuthSession();
        setAuthStatus('needs-auth');
      }
    });
    return () => {
      active = false;
    };
  }, []);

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
        bio: next.bio ?? '',
        avatarColor: next.color,
        accessory: next.accessory,
        appearanceJson: encodeAppearance(next)
      })
    }).catch(() => {
      // Offline mode keeps localStorage profile
    });
  }, []);

  const handleSwitchAccount = useCallback(() => {
    const token = getDeviceToken();
    if (token) {
      void apiRequest('/api/auth/logout', {
        method: 'POST',
        body: JSON.stringify({ deviceToken: token })
      }).catch(() => {});
    }
    clearAuthSession();
    setIsAvatarModalOpen(false);
    setAuthStatus('needs-auth');
  }, []);

  const clearTargetOverride = useCallback(() => {}, []);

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

  const enterZone = useCallback(
    (zone: ZoneConfig) => {
      setOpenZone(null);
      setIsChatOpen(false);
      setIsPlayMenuOpen(false);
      setActiveInterior(zone.id);
      updateStatusBadge(zone.statusBadge);
    },
    [updateStatusBadge]
  );

  // Everyone is told which space we are in, so they see us there and not standing outside
  const sendZone = multiplayer.sendZone;
  useEffect(() => {
    sendZone(activeInterior);
  }, [activeInterior, sendZone]);

  const { remotePlayers, requestWhisperHistory, identify, lastWhisper } = multiplayer;
  const openPlayerCard = useCallback(
    (sessionId: string) => {
      const found = remotePlayers.find((p) => p.id === sessionId);
      setSelectedPlayerId(sessionId);
      setSelectedPlayerName(found?.nickname ?? '친구');
      setWhisperNotice((prev) => (prev?.from === sessionId ? null : prev));
      requestWhisperHistory(sessionId);
    },
    [remotePlayers, requestWhisperHistory]
  );

  // Signing in after the room was joined as a guest: tell the room which account this is
  useEffect(() => {
    if (authStatus === 'authenticated' && multiplayer.connected) identify();
  }, [authStatus, multiplayer.connected, identify]);

  // A whisper from someone whose card is not open shows up as a notification chip
  const selectedPlayerIdRef = useRef<string | null>(null);
  selectedPlayerIdRef.current = selectedPlayerId;
  useEffect(() => {
    if (!lastWhisper || lastWhisper.from === selectedPlayerIdRef.current) return;
    setWhisperNotice({ from: lastWhisper.from, nickname: lastWhisper.nickname, text: lastWhisper.text });
    const timer = window.setTimeout(() => setWhisperNotice(null), 8000);
    return () => window.clearTimeout(timer);
  }, [lastWhisper]);

  const exitInterior = useCallback(() => {
    setActiveInterior('plaza');
    setOpenZone(null);
    setIsStudying(false);
    setAmbienceOn(false);
    studyAmbience.stop();
    updateStatusBadge('✨ 궤도 산책 중');
  }, [updateStatusBadge]);

  useEffect(() => {
    if (!isStudying) return;
    const id = window.setInterval(() => {
      setStudyElapsed((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isStudying]);

  useEffect(() => {
    if (activeInterior === 'study' && isStudying) {
      updateStatusBadge(`📚 열공 중 (${formatClock(studyElapsed)})`);
    }
  }, [activeInterior, isStudying, studyElapsed, updateStatusBadge]);

  useEffect(() => {
    return () => {
      studyAmbience.stop();
    };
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
      if (e.code === 'KeyE' && nearZone && !isAnyModalOpen && activeInterior === 'plaza') {
        enterZone(nearZone);
      } else if (e.code === 'Escape') {
        if (authStatus === 'needs-auth') return;
        if (selectedPlayerId) {
          setSelectedPlayerId(null);
        } else if (isAnyModalOpen || isChatOpen || isPlayMenuOpen) {
          setOpenZone(null);
          setIsAvatarModalOpen(false);
          setActivityModalTab(null);
          setIsPartyGamesOpen(false);
          setIsChatOpen(false);
          setIsPlayMenuOpen(false);
        } else if (activeInterior !== 'plaza') {
          exitInterior();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeInterior,
    authStatus,
    enterZone,
    exitInterior,
    isAnyModalOpen,
    isChatOpen,
    isPlayMenuOpen,
    nearZone,
    selectedPlayerId
  ]);

  const activeZoneConfig =
    activeInterior === 'plaza' ? null : (ZONES.find((z) => z.id === activeInterior) ?? null);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#06091A]">
      {/* SF Space Station Hub or Themed 3D Space Interior */}
      <MetaverseCanvas
        profile={profile}
        activeInterior={activeInterior}
        isStudying={isStudying}
        selfId={multiplayer.selfId}
        remotePlayers={multiplayer.remotePlayers}
        remotePlayersLive={multiplayer.remotePlayersRef}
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
        onPoseSync={multiplayer.sendPose}
        targetOverride={null}
        onClearTargetOverride={clearTargetOverride}
        nearZone={nearZone}
        onNearZoneChange={setNearZone}
        onOpenZone={enterZone}
        onOpenFeatureModal={(arcadeGame) => {
          if (arcadeGame) setSelectedArcadeGame(arcadeGame);
          if (activeZoneConfig) setOpenZone(activeZoneConfig);
        }}
        isModalOpen={isAnyModalOpen}
        onSelectPlayer={openPlayerCard}
      />

      {/* Incoming whisper notification */}
      {whisperNotice && !isAnyModalOpen && (
        <button
          type="button"
          onClick={() => openPlayerCard(whisperNotice.from)}
          className="app-glass-light fixed left-1/2 top-16 z-40 flex max-w-[min(22rem,calc(100vw-1.5rem))] -translate-x-1/2 cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-[#3A2D28] shadow-lg sm:top-20"
        >
          <span>💌</span>
          <span className="shrink-0">{whisperNotice.nickname}</span>
          <span className="min-w-0 truncate font-medium text-[#6B574C]">{whisperNotice.text}</span>
        </button>
      )}

      {selectedPlayerId && !isAnyModalOpen && (
        <PlayerCardPanel
          player={remotePlayers.find((p) => p.id === selectedPlayerId) ?? null}
          fallbackNickname={selectedPlayerName}
          messages={multiplayer.whisperThreads[selectedPlayerId] ?? []}
          recorded={multiplayer.whisperRecorded[selectedPlayerId]}
          connected={multiplayer.connected}
          onSend={(text) => multiplayer.sendWhisper(selectedPlayerId, text)}
          onClose={() => setSelectedPlayerId(null)}
        />
      )}

      {/* Silent Auto-Reconnect Toast */}
      {authStatus === 'checking' && (
        <div className="app-glass-light fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-bold text-[#3A2D28]">
          ✨ 내 아바타 자동 연결 중...
        </div>
      )}

      {/* Themed 3D Interior HUD vs Space Station Plaza HUD */}
      {activeInterior !== 'plaza' && activeZoneConfig ? (
        <>
          <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4">
            <button
              type="button"
              onClick={exitInterior}
              className="app-glass-light pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold text-[#3A2D28] transition hover:brightness-105"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#FF85A9]" />
              <span>광장으로</span>
            </button>

            {activeInterior === 'study' ? (
              <div className="app-glass-light pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-[#3A2D28]">
                <button
                  type="button"
                  onClick={() => {
                    if (ambienceOn) {
                      studyAmbience.stop();
                      setAmbienceOn(false);
                    } else {
                      studyAmbience.start(ambiencePreset, ambienceVolume);
                      setAmbienceOn(true);
                    }
                  }}
                  className={`flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    ambienceOn
                      ? 'bg-[#66C7A3] text-white'
                      : 'bg-[#F4EAE4] text-[#5C4B43]'
                  }`}
                >
                  {ambienceOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  <span>백색소음 {ambienceOn ? 'ON' : 'OFF'}</span>
                </button>

                {(['cafe', 'rain', 'library'] as AmbiencePreset[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setAmbiencePreset(p);
                      if (ambienceOn) {
                        studyAmbience.setPreset(p);
                      } else {
                        studyAmbience.start(p, ambienceVolume);
                        setAmbienceOn(true);
                      }
                    }}
                    className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      ambiencePreset === p
                        ? 'bg-[#FF9EBB] text-white'
                        : 'bg-[#F4EAE4] text-[#7D6B63]'
                    }`}
                  >
                    {p === 'cafe' ? '카페' : p === 'rain' ? '빗소리' : '도서관'}
                  </button>
                ))}

                <input
                  type="range"
                  min={5}
                  max={100}
                  value={ambienceVolume}
                  aria-label="백색소음 크기"
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setAmbienceVolume(val);
                    studyAmbience.setVolume(val);
                  }}
                  className="w-16 accent-[#66C7A3]"
                />
              </div>
            ) : (
              <div className="app-glass-light pointer-events-auto flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold text-[#3A2D28]">
                <span>{activeZoneConfig.emoji}</span>
                <span>{activeZoneConfig.name}</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setOpenZone(activeZoneConfig)}
              className="pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FF85A9] to-[#B794F4] px-4 py-2 text-xs font-bold text-white shadow-lg transition hover:brightness-105"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>
                {activeInterior === 'study'
                  ? '기록 · 통계'
                  : activeInterior === 'cinema'
                    ? '영화 탐색 · 추천'
                    : activeInterior === 'arcade'
                      ? '오락실 게임 · 랭킹'
                      : activeInterior === 'cafe'
                        ? '라운지 수다 · 음성'
                        : '선곡 · 예약 큐'}
              </span>
            </button>
          </header>

          {/* Compact Non-Blocking Bottom Space Quick Dock & Indoor Joystick */}
          {!isAnyModalOpen && (
            <>
              <div className="pointer-events-none fixed bottom-20 left-3 z-30 sm:bottom-5 sm:left-5">
                <div className="pointer-events-auto">
                  <VirtualJoystick
                    onChange={(vec) => {
                      joystickRef.current = vec;
                    }}
                  />
                </div>
              </div>
              <div className="pointer-events-none fixed inset-x-0 bottom-4 z-30 flex justify-center px-3">
                {activeInterior === 'study' && (
                  <div className="app-glass-light pointer-events-auto flex items-center gap-3 rounded-full px-4 py-2 text-[#3A2D28]">
                    <Headphones className="h-4 w-4 text-[#66C7A3]" />
                    <div className="flex items-baseline gap-2">
                      <span className="text-[11px] font-bold text-[#5C4B43]">함께 열공</span>
                      <span className="font-mono text-base font-extrabold tracking-tight">
                        {formatClock(studyElapsed)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsStudying((prev) => !prev)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#66C7A3] px-3 py-1 text-xs font-bold text-white hover:brightness-105"
                    >
                      {isStudying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      {isStudying ? '쉬기' : '집중 시작'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenZone(activeZoneConfig)}
                      className="cursor-pointer rounded-full bg-[#F4EAE4] px-3 py-1 text-xs font-bold text-[#3A2D28]"
                    >
                      저장
                    </button>
                  </div>
                )}

                {activeInterior === 'cinema' && (
                  <div className="app-glass-light pointer-events-auto flex items-center gap-2.5 rounded-full px-4 py-2 text-[#3A2D28]">
                    <span className="text-xs font-bold text-[#7D6B63]">🍿 상영관</span>
                    <button
                      type="button"
                      onClick={() => setOpenZone(activeZoneConfig)}
                      className="cursor-pointer rounded-full bg-gradient-to-r from-[#FF85A9] to-[#F472B6] px-4 py-1.5 text-xs font-bold text-white shadow-sm"
                    >
                      🎬 영화 검색 · 취향 서랍
                    </button>
                  </div>
                )}

                {activeInterior === 'arcade' && (
                  <div className="app-glass-light pointer-events-auto flex items-center gap-2.5 rounded-full px-4 py-2 text-[#3A2D28]">
                    <span className="text-xs font-bold text-[#7D6B63]">🕹️ 아케이드</span>
                    <button
                      type="button"
                      onClick={() => setOpenZone(activeZoneConfig)}
                      className="cursor-pointer rounded-full bg-gradient-to-r from-[#7DD3FC] to-[#818CF8] px-4 py-1.5 text-xs font-bold text-white shadow-sm"
                    >
                      🎮 스트레스 게임 3종
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsPartyGamesOpen(true)}
                      className="cursor-pointer rounded-full bg-gradient-to-r from-[#FF85A9] to-[#B794F4] px-4 py-1.5 text-xs font-bold text-white shadow-sm"
                    >
                      🎉 같이 하는 게임
                    </button>
                  </div>
                )}

                {activeInterior === 'cafe' && (
                  <div className="app-glass-light pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-[#3A2D28]">
                    {[
                      { id: 'smoothie', label: '🍓 스무디' },
                      { id: 'macaron', label: '🍵 말차' },
                      { id: 'americano', label: '🧊 아아' }
                    ].map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => multiplayer.sendDrink(multiplayer.drink === d.id ? '' : d.id)}
                        className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                          multiplayer.drink === d.id
                            ? 'bg-[#FF9EBB] text-white'
                            : 'bg-[#F4EAE4] text-[#5C4B43] hover:bg-[#FFEAF2]'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setOpenZone(activeZoneConfig)}
                      className="cursor-pointer rounded-full bg-gradient-to-r from-[#FF85A9] to-[#B794F4] px-3 py-1 text-[11px] font-bold text-white"
                    >
                      💬 라운지 수다
                    </button>
                  </div>
                )}

                {activeInterior === 'karaoke' && (
                  <div className="app-glass-light pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-[#3A2D28]">
                    <span className="max-w-[140px] truncate text-[11px] font-bold text-[#6D4C96]">
                      {multiplayer.karaokeCurrent
                        ? `🎵 ${multiplayer.karaokeCurrent.title}`
                        : '🎤 무대 대기 중'}
                    </span>
                    {['👏', '✨', '💃'].map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => multiplayer.sendEmoji(em)}
                        className="cursor-pointer rounded-full bg-[#F4EAE4] px-2 py-1 text-xs hover:bg-[#FFEAF2]"
                      >
                        {em}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setOpenZone(activeZoneConfig)}
                      className="cursor-pointer rounded-full bg-gradient-to-r from-[#A78BFA] to-[#EC4899] px-3 py-1 text-[11px] font-bold text-white"
                    >
                      🎤 예약 큐 · MR
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          {/* Clean App-Style Top Bar */}
          <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-2 p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              {/* Left: Brand Pill + Active Profile Chip */}
              <div className="pointer-events-auto flex min-w-0 items-center gap-2">
                <div className="app-glass-light flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1.5 sm:gap-2 sm:px-3">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#FF9EBB] to-[#C9B6F2] text-white">
                    <Sparkles className="h-3 w-3" />
                  </span>
                  <span className="hidden text-xs font-extrabold tracking-tight text-[#3A2D28] sm:inline sm:text-sm">
                    MellowTown
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F4EAE4] px-2 py-0.5 text-[10px] font-bold text-[#6B574C]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    {multiplayer.connected ? `${multiplayer.remotePlayers.length + 1}` : '1'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setIsAvatarModalOpen(true)}
                  className="app-glass-light flex min-w-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 transition hover:brightness-105 sm:px-3"
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white"
                    style={{ backgroundColor: profile.color }}
                  />
                  <span className="max-w-[78px] truncate text-xs font-bold text-[#3A2D28] sm:max-w-[140px]">
                    {profile.nickname}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#8C776E]" />
                </button>
              </div>

              {/* Right: Clean Minimal Utility Controls */}
              <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void multiplayer.toggleMic()}
                  aria-label="근접 음성 토글"
                  className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold shadow-md transition ${
                    multiplayer.micOn
                      ? 'bg-[#66C7A3] text-white'
                      : 'app-glass-light text-[#3A2D28] hover:brightness-105'
                  }`}
                >
                  {multiplayer.micOn ? (
                    <Mic className="h-3.5 w-3.5" />
                  ) : (
                    <MicOff className="h-3.5 w-3.5 text-[#7D6B63]" />
                  )}
                  <span className="hidden sm:inline">{multiplayer.micOn ? '음성 ON' : '음성'}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setCameraMode((prev) => (prev === 'follow' ? 'overview' : 'follow'))
                  }
                  className="app-glass-light flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold text-[#3A2D28] transition hover:brightness-105"
                >
                  {cameraMode === 'follow' ? (
                    <>
                      <Eye className="h-3.5 w-3.5 text-[#60A5FA]" />
                      <span className="hidden sm:inline">전체뷰</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-3.5 w-3.5 text-[#FF85A9]" />
                      <span className="hidden sm:inline">내 아바타</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleCopyShare()}
                  aria-label="친구 초대 링크 복사"
                  className="app-glass-light flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold text-[#3A2D28] transition hover:brightness-105"
                >
                  <Share2 className="h-3.5 w-3.5 text-[#F472B6]" />
                  <span className="hidden sm:inline">{copiedToast ? '복사됨!' : '초대'}</span>
                  {copiedToast && <span className="text-[10px] sm:hidden">복사됨</span>}
                </button>
              </div>
            </div>

            {/* Active OX Quiz Banner */}
            {multiplayer.oxQuestion && !isAnyModalOpen && (
              <div className="app-glass-light pointer-events-auto mx-auto flex items-center gap-2 rounded-full px-3.5 py-1 text-[11px] font-bold text-[#3A2D28]">
                <span>⭕❌ {multiplayer.oxQuestion}</span>
                <button
                  type="button"
                  onClick={() => setActivityModalTab('ox')}
                  className="cursor-pointer rounded-full bg-[#66C7A3] px-2.5 py-0.5 text-[10px] font-bold text-white"
                >
                  투표
                </button>
              </div>
            )}
          </header>

          {/* Bottom-Left: Compact Virtual Thumbstick (placed above dock on mobile) */}
          {!isAnyModalOpen && (
            <div className="pointer-events-none fixed bottom-24 left-3 z-30 flex flex-col items-start gap-1.5 sm:bottom-5 sm:left-5">
              <div className="pointer-events-auto">
                <VirtualJoystick
                  onChange={(vec) => {
                    joystickRef.current = vec;
                  }}
                />
              </div>
              <span className="app-glass-light hidden rounded-full px-3 py-1 text-[10px] font-semibold text-[#6B574C] md:inline-block">
                바닥·의자 클릭 이동 · 드래그 회전
              </span>
            </div>
          )}

          {/* Contextual Enter Zone Floating Pill (above bottom dock) */}
          <AnimatePresence>
            {nearZone && !isAnyModalOpen && (
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.94 }}
                className="pointer-events-none fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 sm:bottom-24"
              >
                <button
                  type="button"
                  onClick={() => enterZone(nearZone)}
                  className="pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full border border-white/80 bg-gradient-to-r from-[#FF85A9] to-[#B794F4] px-5 py-2.5 text-xs font-bold text-white shadow-xl transition active:scale-95 sm:text-sm"
                >
                  <span>{nearZone.emoji}</span>
                  <span>{nearZone.name} 입장 (E)</span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Popover Menus for Play & Quick Chat */}
          {!isAnyModalOpen && (
            <div className="pointer-events-none fixed right-3 bottom-20 z-30 flex flex-col items-end gap-2 sm:right-5 sm:bottom-24">
              <AnimatePresence>
                {isPlayMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.94 }}
                    className="app-glass-light pointer-events-auto flex flex-col gap-1 rounded-3xl p-2 text-xs font-bold text-[#3A2D28]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        multiplayer.rollDice();
                        setIsPlayMenuOpen(false);
                      }}
                      className="flex cursor-pointer items-center gap-2 rounded-2xl px-3.5 py-2 hover:bg-[#FFF0F5]"
                    >
                      <Dices className="h-4 w-4 text-[#F59E0B]" /> 주사위 굴리기
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivityModalTab('screen');
                        setIsPlayMenuOpen(false);
                      }}
                      className="flex cursor-pointer items-center gap-2 rounded-2xl px-3.5 py-2 hover:bg-[#FFF0F5]"
                    >
                      <Tv className="h-4 w-4 text-[#38BDF8]" /> 공유 스크린 (유튜브)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivityModalTab('ox');
                        setIsPlayMenuOpen(false);
                      }}
                      className="flex cursor-pointer items-center gap-2 rounded-2xl px-3.5 py-2 hover:bg-[#FFF0F5]"
                    >
                      <span className="text-sm">⭕</span> OX 퀴즈
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActivityModalTab('doodle');
                        setIsPlayMenuOpen(false);
                      }}
                      className="flex cursor-pointer items-center gap-2 rounded-2xl px-3.5 py-2 hover:bg-[#FFF0F5]"
                    >
                      <Palette className="h-4 w-4 text-[#FF85A9]" /> 같이 낙서하기
                    </button>
                  </motion.div>
                )}

                {isChatOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 12, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.95 }}
                    className="app-glass-light pointer-events-auto w-72 rounded-[26px] p-3.5 text-[#3A2D28]"
                  >
                    <div className="flex items-center justify-between pb-2">
                      <span className="text-xs font-extrabold text-[#C94B77]">
                        빠른 말풍선 · 감정표현
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsChatOpen(false)}
                        className="cursor-pointer rounded-full p-1 text-[#8C776E] hover:bg-[#F4EAE4]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mb-2.5 flex justify-between gap-1">
                      {['❤️', '✨', '👏', '💃', '☕'].map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => multiplayer.sendEmoji(em)}
                          className="flex-1 cursor-pointer rounded-2xl bg-[#FFF6F1] py-1.5 text-base transition hover:bg-[#FFEAF2] active:scale-90"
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
                        placeholder="말풍선 남기기..."
                        className="min-w-0 flex-1 rounded-2xl border border-[#EFE2DA] bg-white/90 px-3 py-2 text-xs font-medium text-[#3A2D28] placeholder-[#A8968D] outline-none focus:border-[#FF9EBB]"
                      />
                      <button
                        type="submit"
                        aria-label="보내기"
                        className="cursor-pointer rounded-2xl bg-gradient-to-r from-[#FF85A9] to-[#B794F4] px-3 text-white shadow-sm"
                      >
                        <Send className="h-3.5 w-3.5" />
                      </button>
                    </form>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Unified Floating App Dock (Bottom-Center) */}
          {!isAnyModalOpen && (
            <nav
              aria-label="공간 이동 및 소셜 독"
              className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex justify-center px-2 sm:bottom-5"
            >
              <div className="app-glass-light no-scrollbar pointer-events-auto flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[22px] p-1 sm:gap-1.5 sm:rounded-[24px] sm:px-2.5 sm:py-2">
                {ZONES.map((zone) => {
                  const isNear = nearZone?.id === zone.id;
                  return (
                    <button
                      key={zone.id}
                      type="button"
                      onClick={() => enterZone(zone)}
                      className={`flex shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded-2xl px-2 py-1 text-[10px] font-bold transition sm:flex-row sm:gap-1.5 sm:px-3 sm:py-2 sm:text-[11px] ${
                        isNear
                          ? 'bg-gradient-to-r from-[#FF85A9] to-[#B794F4] text-white shadow-sm'
                          : 'text-[#4A3B32] hover:bg-[#FFF1F5]'
                      }`}
                    >
                      <span className="text-sm leading-none sm:leading-normal">{zone.emoji}</span>
                      <span>{DOCK_SHORT_NAMES[zone.id] ?? zone.name}</span>
                    </button>
                  );
                })}

                <div className="mx-0.5 h-6 w-px shrink-0 bg-[#E9DCD5] sm:h-5" />

                <button
                  type="button"
                  onClick={() => {
                    setIsPlayMenuOpen((prev) => !prev);
                    setIsChatOpen(false);
                  }}
                  aria-label="놀거리 열기"
                  className={`flex shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded-2xl px-2 py-1 text-[10px] font-bold transition sm:flex-row sm:gap-1 sm:px-3 sm:py-2 sm:text-[11px] ${
                    isPlayMenuOpen
                      ? 'bg-[#3A2D28] text-white'
                      : 'text-[#4A3B32] hover:bg-[#FFF1F5]'
                  }`}
                >
                  <Gamepad2 className="h-3.5 w-3.5 text-[#F59E0B]" />
                  <span>놀거리</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsChatOpen((prev) => !prev);
                    setIsPlayMenuOpen(false);
                  }}
                  aria-label="수다 열기"
                  className={`flex shrink-0 cursor-pointer flex-col items-center gap-0.5 rounded-2xl px-2.5 py-1 text-[10px] font-bold transition sm:flex-row sm:gap-1 sm:px-3 sm:py-2 sm:text-[11px] ${
                    isChatOpen
                      ? 'bg-gradient-to-r from-[#FF85A9] to-[#B794F4] text-white shadow-sm'
                      : 'bg-[#FFEAF2] text-[#C94B77] hover:bg-[#FFD9E7]'
                  }`}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>수다</span>
                </button>
              </div>
            </nav>
          )}
        </>
      )}

      {/* Lazy-Loaded Modals */}
      <Suspense fallback={null}>
        {openZone && (
          <SpaceModal
            zone={openZone}
            nickname={profile.nickname}
            multiplayer={multiplayer}
            initialStudySeconds={studyElapsed}
            initialArcadeGame={selectedArcadeGame}
            onSavedStudy={() => {
              setStudyElapsed(0);
              setIsStudying(false);
            }}
            onStatusChange={updateStatusBadge}
            onClose={() => setOpenZone(null)}
          />
        )}

        {isPartyGamesOpen && (
          <PartyGamesModal
            selfId={multiplayer.selfId}
            connected={multiplayer.connected}
            rps={multiplayer.rpsGame}
            ladder={multiplayer.ladderGame}
            send={multiplayer.sendPartyGame}
            onClose={() => setIsPartyGamesOpen(false)}
          />
        )}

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

        {isAvatarModalOpen && (
          <AvatarCustomizerModal
            profile={profile}
            onSave={handleSaveAvatar}
            onSwitchAccount={handleSwitchAccount}
            onClose={() => setIsAvatarModalOpen(false)}
          />
        )}

        {authStatus === 'needs-auth' && (
          <AuthOnboardingModal
            initialProfile={profile}
            onAuthenticated={(authedProfile) => {
              setProfile(authedProfile);
              setAuthStatus('authenticated');
            }}
          />
        )}
      </Suspense>
    </div>
  );
}

export default App;
