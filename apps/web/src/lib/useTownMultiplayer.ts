import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Client, type Room } from 'colyseus.js';
import type {
  AccessoryType,
  AvatarPoseMode,
  AvatarProfile,
  BackGearType,
  CharacterType,
  OutfitType
} from '../components/three/PastelAvatar';
import { computeProximityVolume } from '../world/movementMath';
import { encodeAppearance, getDeviceToken, parseAppearance, WS_URL } from './api';

export interface RemotePlayer {
  id: string;
  characterType?: CharacterType;
  nickname: string;
  avatarColor: string;
  accessory: AccessoryType;
  skinColor?: string;
  hairColor?: string;
  bottomColor?: string;
  shoeColor?: string;
  eyeColor?: string;
  auraColor?: string;
  backGear?: BackGearType;
  outfit?: OutfitType;
  bio?: string;
  statusBadge: string;
  drink: string;
  oxVote: string;
  voiceActive: boolean;
  x: number;
  z: number;
  /** Height above the floor (raised seats) and the space the player is in ('plaza' or an interior). */
  y?: number;
  zone?: string;
  rotationY: number;
  poseMode?: AvatarPoseMode;
  seatHeight?: number;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  nickname: string;
  text: string;
  timestamp: number;
}

export interface KaraokeQueueItem {
  id: string;
  title: string;
  artist: string;
  youtubeUrl: string;
  requestedBy: string;
  keyOffset: number;
}

export interface DoodleStroke {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

/** One line of a private 1:1 conversation with another player. */
export interface WhisperMessage {
  id: string;
  mine: boolean;
  text: string;
  timestamp: number;
}

/** A whisper that just arrived from someone else (used for the notification chip). */
export interface IncomingWhisper {
  from: string;
  nickname: string;
  text: string;
  timestamp: number;
}

interface WhisperWire {
  from: string;
  to: string;
  nickname: string;
  text: string;
  timestamp: number;
  recorded: boolean;
}

export type RpsChoice = 'rock' | 'paper' | 'scissors';

/** Rock-paper-scissors knockout as the server reports it. Hands are null until revealed. */
export interface RpsGameView {
  phase: 'lobby' | 'choosing' | 'reveal' | 'finished';
  round: number;
  remainingMs: number;
  /** Local clock time when choosing ends (filled in when the state arrives). */
  deadlineAt: number;
  winnerId: string | null;
  lastResult: 'win' | 'draw' | 'timeout' | null;
  lastEliminated: string[];
  players: { id: string; nickname: string; alive: boolean; chosen: boolean; choice: RpsChoice | null }[];
}

export interface LadderGameView {
  phase: 'setup' | 'revealing' | 'done';
  entries: { id: string; name: string; ownerId: string | null }[];
  results: string[];
  rows: number;
  stepMs: number;
  rungs: boolean[][];
  paths: { points: [number, number][]; endColumn: number }[];
  revealed: number;
}

export interface DiceRollEvent {
  sessionId: string;
  nickname: string;
  value: number;
  timestamp: number;
}

interface RawPlayerState extends Omit<RemotePlayer, 'hairColor' | 'bottomColor' | 'shoeColor' | 'eyeColor' | 'backGear' | 'outfit'> {
  appearanceJson?: string;
}

interface RawTownState {
  players?: {
    forEach: (cb: (val: RawPlayerState, key: string) => void) => void;
  };
  karaokeCurrent?: KaraokeQueueItem;
  karaokeQueue?: Iterable<KaraokeQueueItem>;
  oxQuestion?: string;
  sharedVideoId?: string;
}

function resolveRoomCode(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('room')?.trim();
    if (fromUrl) return fromUrl.slice(0, 32);
  } catch {
    // ignore
  }
  return 'mellow-plaza';
}

export function extractYoutubeIdClient(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./, '');
    let id = '';
    if (host === 'youtu.be') id = u.pathname.slice(1).split('/')[0] ?? '';
    else if (host === 'youtube.com' || host === 'm.youtube.com') {
      id = u.searchParams.get('v') ?? (u.pathname.split('/')[2] ?? '');
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function useTownMultiplayer(profile: AvatarProfile) {
  const roomCode = useMemo(() => resolveRoomCode(), []);
  const roomRef = useRef<Room<RawTownState> | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRefs = useRef<Map<string, HTMLAudioElement>>(new Map());
  const remotePlayersRef = useRef<RemotePlayer[]>([]);
  const remoteSignatureRef = useRef('');
  const karaokeSignatureRef = useRef('');
  const localPosRef = useRef<{ x: number; z: number; y?: number }>({ x: 0, z: 3.2 });
  const localZoneRef = useRef('plaza');
  const localRotationRef = useRef(0);
  const hasMovedRef = useRef(false);
  const lastPoseRef = useRef<{ poseMode: AvatarPoseMode; seatHeight: number }>({
    poseMode: 'stand',
    seatHeight: 0.45
  });
  const drinkRef = useRef('');
  const profileRef = useRef(profile);
  const lastMoveSentRef = useRef(0);

  const [connected, setConnected] = useState(false);
  const [selfId, setSelfId] = useState<string>('local-self');
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayer[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  /** Whisper threads keyed by the other player's session id. */
  const [whisperThreads, setWhisperThreads] = useState<Record<string, WhisperMessage[]>>({});
  /** Whether the thread with that player is stored on the server (both signed in). */
  const [whisperRecorded, setWhisperRecorded] = useState<Record<string, boolean>>({});
  const [lastWhisper, setLastWhisper] = useState<IncomingWhisper | null>(null);
  const [rpsGame, setRpsGame] = useState<RpsGameView | null>(null);
  const [ladderGame, setLadderGame] = useState<LadderGameView | null>(null);
  const [bubbles, setBubbles] = useState<Record<string, string>>({});
  const [emojis, setEmojis] = useState<Record<string, string>>({});
  const [micOn, setMicOn] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [drink, setDrinkState] = useState('');
  const [karaokeCurrent, setKaraokeCurrent] = useState<KaraokeQueueItem | null>(null);
  const [karaokeQueue, setKaraokeQueue] = useState<KaraokeQueueItem[]>([]);
  const [oxQuestion, setOxQuestion] = useState('');
  const [selfOxVote, setSelfOxVote] = useState<'' | 'O' | 'X'>('');
  const [sharedVideoId, setSharedVideoId] = useState('');
  const [lastDiceRoll, setLastDiceRoll] = useState<DiceRollEvent | null>(null);
  const [doodleStrokes, setDoodleStrokes] = useState<DoodleStroke[]>([]);

  const updateProximityAudioVolumes = useCallback(() => {
    const { x, z } = localPosRef.current;
    for (const remote of remotePlayersRef.current) {
      const audioEl = remoteAudioRefs.current.get(remote.id);
      if (audioEl) {
        // Each space has its own coordinates: people in another space are out of earshot
        audioEl.volume =
          (remote.zone ?? 'plaza') === localZoneRef.current
            ? computeProximityVolume(x, z, remote.x, remote.z)
            : 0;
      }
    }
  }, []);

  const showBubble = useCallback((sessionId: string, text: string) => {
    setBubbles((prev) => ({ ...prev, [sessionId]: text }));
    window.setTimeout(() => {
      setBubbles((prev) => {
        if (prev[sessionId] !== text) return prev;
        const copy = { ...prev };
        delete copy[sessionId];
        return copy;
      });
    }, 5000);
  }, []);

  const showEmoji = useCallback((sessionId: string, emoji: string) => {
    setEmojis((prev) => ({ ...prev, [sessionId]: emoji }));
    window.setTimeout(() => {
      setEmojis((prev) => {
        if (prev[sessionId] !== emoji) return prev;
        const copy = { ...prev };
        delete copy[sessionId];
        return copy;
      });
    }, 3200);
  }, []);

  const cleanupPeer = useCallback((peerId: string) => {
    const pc = peersRef.current.get(peerId);
    if (pc) {
      pc.close();
      peersRef.current.delete(peerId);
    }
    const audioEl = remoteAudioRefs.current.get(peerId);
    if (audioEl) {
      audioEl.srcObject = null;
      audioEl.remove();
      remoteAudioRefs.current.delete(peerId);
    }
  }, []);

  const closeAllPeers = useCallback(() => {
    for (const peerId of Array.from(peersRef.current.keys())) {
      cleanupPeer(peerId);
    }
  }, [cleanupPeer]);

  /**
   * Puts the local microphone on a peer connection. Works for a brand-new connection and for
   * one that already exists as listen-only (the peer called us before our mic was on), which
   * is why tracks cannot only be added at creation time.
   */
  const attachLocalTracks = useCallback((pc: RTCPeerConnection) => {
    const stream = localStreamRef.current;
    if (!stream) return;
    for (const track of stream.getAudioTracks()) {
      if (pc.getSenders().some((sender) => sender.track === track)) continue;
      const reusable = pc
        .getTransceivers()
        .find(
          (t) =>
            t.currentDirection !== 'stopped' &&
            t.receiver.track.kind === 'audio' &&
            t.sender.track === null
        );
      if (reusable) {
        void reusable.sender.replaceTrack(track).catch(() => {});
        if (typeof reusable.sender.setStreams === 'function') {
          reusable.sender.setStreams(stream);
        }
        if (reusable.direction === 'recvonly') reusable.direction = 'sendrecv';
        else if (reusable.direction === 'inactive') reusable.direction = 'sendonly';
      } else {
        pc.addTrack(track, stream);
      }
    }
  }, []);

  const createPeerConnection = useCallback(
    (targetId: string, room: Room<RawTownState>) => {
      const existing = peersRef.current.get(targetId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          room.send('rtc_ice', { targetId, candidate: event.candidate.toJSON() });
        }
      };

      // Single place that creates offers: fires when a track or direction change needs signaling
      pc.onnegotiationneeded = () => {
        void (async () => {
          try {
            if (pc.signalingState !== 'stable') return;
            const offer = await pc.createOffer();
            if (pc.signalingState !== 'stable') return;
            await pc.setLocalDescription(offer);
            room.send('rtc_offer', { targetId, sdp: offer });
          } catch {
            // ignore: the next negotiation attempt will retry
          }
        })();
      };

      pc.ontrack = (event) => {
        const stream = event.streams[0] ?? new MediaStream([event.track]);
        let audio = remoteAudioRefs.current.get(targetId);
        if (!audio) {
          audio = document.createElement('audio');
          audio.autoplay = true;
          audio.style.display = 'none';
          document.body.appendChild(audio);
          remoteAudioRefs.current.set(targetId, audio);
        }
        audio.srcObject = stream;
        updateProximityAudioVolumes();
      };

      peersRef.current.set(targetId, pc);
      return pc;
    },
    [updateProximityAudioVolumes]
  );

  useEffect(() => {
    profileRef.current = profile;
  });

  useEffect(() => {
    let cancelled = false;
    let retryTimer: number | undefined;
    let failedAttempts = 0;
    const client = new Client(WS_URL);

    const scheduleReconnect = () => {
      if (cancelled) return;
      // 1s, 2s, 4s ... capped at 30s so a restarted server / tunnel is picked up automatically
      // The random part keeps every browser from hitting the server in the same instant
      const delayMs =
        Math.min(30000, 1000 * 2 ** Math.min(failedAttempts, 5)) + Math.floor(Math.random() * 700);
      failedAttempts += 1;
      retryTimer = window.setTimeout(connect, delayMs);
    };

    const connect = () => {
      if (cancelled) return;
      const joinProfile = profileRef.current;

      client
        .joinOrCreate<RawTownState>('town', {
          roomCode,
          nickname: joinProfile.nickname,
          avatarColor: joinProfile.color,
          accessory: joinProfile.accessory,
          appearanceJson: encodeAppearance(joinProfile),
          statusBadge: joinProfile.statusBadge,
          // Proves which account this is, so whispers between two accounts can be stored
          deviceToken: getDeviceToken()
        })
        .then((room) => {
          if (cancelled) {
            void room.leave();
            return;
          }
          failedAttempts = 0;
          roomRef.current = room;
          setConnected(true);
          setSelfId(room.sessionId);

          // The profile may have changed while joining (auto-login finishing), and after a
          // reconnect the server only knows a fresh spawn point: push the current local state.
          const latest = profileRef.current;
          room.send('profile', {
            nickname: latest.nickname,
            avatarColor: latest.color,
            accessory: latest.accessory,
            appearanceJson: encodeAppearance(latest)
          });
          if (latest.statusBadge !== undefined) room.send('status', latest.statusBadge);
          if (localZoneRef.current !== 'plaza') room.send('zone', localZoneRef.current);
          if (hasMovedRef.current) {
            room.send('move', { ...localPosRef.current, rotationY: localRotationRef.current });
          }
          if (lastPoseRef.current.poseMode !== 'stand') room.send('pose', lastPoseRef.current);
          if (drinkRef.current) room.send('drink', drinkRef.current);
          if (localStreamRef.current) room.send('voice_status', true);

          const knownPlayerIds = new Set<string>();

          const syncState = (state: RawTownState) => {
            const others: RemotePlayer[] = [];
            state.players?.forEach((p, key) => {
              if (key === room.sessionId) {
                setSelfOxVote((p.oxVote as '' | 'O' | 'X') || '');
              } else {
                const parsedAppearance = parseAppearance(p.appearanceJson);
                others.push({
                  id: key,
                  nickname: p.nickname,
                  avatarColor: p.avatarColor,
                  accessory: (p.accessory as AccessoryType) || 'ribbon',
                  ...parsedAppearance,
                  statusBadge: p.statusBadge,
                  drink: p.drink,
                  oxVote: p.oxVote || '',
                  voiceActive: Boolean(p.voiceActive),
                  x: p.x,
                  z: p.z,
                  y: typeof p.y === 'number' ? p.y : 0,
                  zone: p.zone || 'plaza',
                  rotationY: p.rotationY,
                  poseMode:
                    p.poseMode === 'lounge-seated' || p.poseMode === 'study-seated'
                      ? p.poseMode
                      : 'stand',
                  seatHeight: typeof p.seatHeight === 'number' ? p.seatHeight : 0.45
                });
              }
            });
            // Positions change many times a second. They are read straight from this ref by the
            // 3D scene every frame; React only re-renders when something else changed (someone
            // joined or left, changed clothes, sat down, entered a room...). Re-rendering the
            // whole app for every step of every player is what made other avatars lag behind.
            remotePlayersRef.current = others;
            const signature = JSON.stringify(
              others.map((o) => ({ ...o, x: 0, y: 0, z: 0, rotationY: 0 }))
            );
            if (signature !== remoteSignatureRef.current) {
              remoteSignatureRef.current = signature;
              setRemotePlayers(others);
            }

            // Voice bookkeeping: drop connections of players who left, and call players who
            // arrived while our microphone is already on (they would otherwise hear nothing).
            const currentIds = new Set(others.map((o) => o.id));
            for (const knownId of Array.from(knownPlayerIds)) {
              if (!currentIds.has(knownId)) {
                knownPlayerIds.delete(knownId);
                cleanupPeer(knownId);
              }
            }
            for (const id of currentIds) {
              if (knownPlayerIds.has(id)) continue;
              knownPlayerIds.add(id);
              if (localStreamRef.current) {
                attachLocalTracks(createPeerConnection(id, room));
              }
            }
            updateProximityAudioVolumes();

            setOxQuestion(state.oxQuestion || '');
            setSharedVideoId(state.sharedVideoId || '');

            // Same idea for karaoke: only hand React a new object when the content changed
            const nextCurrent =
              state.karaokeCurrent && state.karaokeCurrent.id ? { ...state.karaokeCurrent } : null;
            const nextQueue = state.karaokeQueue
              ? Array.from(state.karaokeQueue, (item) => ({ ...item }))
              : null;
            const karaokeSignature = JSON.stringify([nextCurrent, nextQueue]);
            if (karaokeSignature !== karaokeSignatureRef.current) {
              karaokeSignatureRef.current = karaokeSignature;
              setKaraokeCurrent(nextCurrent);
              if (nextQueue) setKaraokeQueue(nextQueue);
            }
          };

          room.onStateChange(syncState);
          room.onMessage('chat', (msg: Omit<ChatMessage, 'id'>) => {
            const entry: ChatMessage = {
              ...msg,
              id: `${msg.sessionId}-${msg.timestamp}-${Math.random()}`
            };
            setChatMessages((prev) => [...prev.slice(-49), entry]);
            showBubble(msg.sessionId, msg.text);
          });

          room.onMessage('whisper', (msg: WhisperWire) => {
            const mine = msg.from === room.sessionId;
            const peerId = mine ? msg.to : msg.from;
            const entry: WhisperMessage = {
              id: `${msg.from}-${msg.timestamp}-${Math.random()}`,
              mine,
              text: msg.text,
              timestamp: msg.timestamp
            };
            setWhisperThreads((prev) => ({
              ...prev,
              [peerId]: [...(prev[peerId] ?? []).slice(-99), entry]
            }));
            setWhisperRecorded((prev) =>
              prev[peerId] === msg.recorded ? prev : { ...prev, [peerId]: msg.recorded }
            );
            if (!mine) {
              setLastWhisper({
                from: msg.from,
                nickname: msg.nickname,
                text: msg.text,
                timestamp: msg.timestamp
              });
            }
          });

          room.onMessage(
            'whisper_history',
            (payload: {
              with: string;
              recorded: boolean;
              messages: { mine: boolean; text: string; timestamp: number }[];
            }) => {
              setWhisperRecorded((prev) => ({ ...prev, [payload.with]: payload.recorded }));
              // Unrecorded conversations only live in this tab: keep what we have
              if (!payload.recorded) return;
              setWhisperThreads((prev) => ({
                ...prev,
                [payload.with]: payload.messages.map((m, idx) => ({
                  id: `h-${payload.with}-${m.timestamp}-${idx}`,
                  mine: m.mine,
                  text: m.text,
                  timestamp: m.timestamp
                }))
              }));
            }
          );

          room.onMessage('rps_state', (view: Omit<RpsGameView, 'deadlineAt'>) => {
            setRpsGame({ ...view, deadlineAt: Date.now() + view.remainingMs });
          });
          room.onMessage('ladder_state', (view: LadderGameView) => {
            setLadderGame(view);
          });

          room.onMessage('whisper_failed', () => {
            // The other player left between opening the card and sending; the card shows it
          });

          room.onMessage('emoji', (payload: { sessionId: string; emoji: string }) => {
            showEmoji(payload.sessionId, payload.emoji);
          });

          room.onMessage('dice', (payload: DiceRollEvent) => {
            setLastDiceRoll(payload);
            showBubble(payload.sessionId, `🎲 주사위 ${payload.value}!`);
          });

          room.onMessage('doodle_stroke', (stroke: DoodleStroke) => {
            setDoodleStrokes((prev) => [...prev.slice(-800), stroke]);
          });

          room.onMessage('doodle_clear', () => {
            setDoodleStrokes([]);
          });

          room.onMessage(
            'rtc_offer',
            async (payload: { fromId: string; sdp: RTCSessionDescriptionInit }) => {
              try {
                const pc = createPeerConnection(payload.fromId, room);
                if (pc.signalingState !== 'stable') {
                  // Both sides offered at once: the smaller session id gives way
                  const polite = room.sessionId < payload.fromId;
                  if (!polite) return;
                  await pc.setLocalDescription({ type: 'rollback' });
                }
                await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
                attachLocalTracks(pc);
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                room.send('rtc_answer', { targetId: payload.fromId, sdp: answer });
              } catch {
                // ignore signaling mismatch
              }
            }
          );

          room.onMessage(
            'rtc_answer',
            async (payload: { fromId: string; sdp: RTCSessionDescriptionInit }) => {
              try {
                const pc = peersRef.current.get(payload.fromId);
                if (pc && pc.signalingState === 'have-local-offer') {
                  await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
                }
              } catch {
                // ignore
              }
            }
          );

          room.onMessage(
            'rtc_ice',
            async (payload: { fromId: string; candidate: RTCIceCandidateInit }) => {
              try {
                const pc = peersRef.current.get(payload.fromId);
                if (pc && payload.candidate) {
                  await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
                }
              } catch {
                // ignore
              }
            }
          );

          room.onLeave(() => {
            if (roomRef.current === room) roomRef.current = null;
            setConnected(false);
            // Session ids are new after a rejoin, so old voice links and avatars are stale
            closeAllPeers();
            remotePlayersRef.current = [];
            setRemotePlayers([]);
            scheduleReconnect();
          });
        })
        .catch(() => {
          setConnected(false);
          scheduleReconnect();
        });
    };

    connect();

    return () => {
      cancelled = true;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      closeAllPeers();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      void roomRef.current?.leave();
      roomRef.current = null;
    };
    // Connect once per roomCode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode]);

  useEffect(() => {
    const appearanceJson = encodeAppearance({
      characterType: profile.characterType,
      nickname: profile.nickname,
      color: profile.color,
      skinColor: profile.skinColor,
      accessory: profile.accessory,
      hairColor: profile.hairColor,
      bottomColor: profile.bottomColor,
      shoeColor: profile.shoeColor,
      eyeColor: profile.eyeColor,
      auraColor: profile.auraColor,
      backGear: profile.backGear,
      outfit: profile.outfit,
      bio: profile.bio
    });
    roomRef.current?.send('profile', {
      nickname: profile.nickname,
      avatarColor: profile.color,
      accessory: profile.accessory,
      appearanceJson
    });
  }, [
    profile.characterType,
    profile.nickname,
    profile.color,
    profile.skinColor,
    profile.accessory,
    profile.hairColor,
    profile.bottomColor,
    profile.shoeColor,
    profile.eyeColor,
    profile.auraColor,
    profile.backGear,
    profile.outfit,
    profile.bio
  ]);

  const sendPose = useCallback((poseMode: AvatarPoseMode, seatHeight = 0.45) => {
    lastPoseRef.current = { poseMode, seatHeight };
    roomRef.current?.send('pose', { poseMode, seatHeight });
  }, []);

  useEffect(() => {
    if (profile.statusBadge !== undefined) {
      roomRef.current?.send('status', profile.statusBadge);
    }
  }, [profile.statusBadge]);

  const sendMove = useCallback(
    (x: number, z: number, rotationY: number, y = 0) => {
      localPosRef.current = { x, z, y };
      localRotationRef.current = rotationY;
      hasMovedRef.current = true;
      updateProximityAudioVolumes();
      const now = performance.now();
      if (now - lastMoveSentRef.current < 55) return;
      lastMoveSentRef.current = now;
      roomRef.current?.send('move', { x, z, y, rotationY });
    },
    [updateProximityAudioVolumes]
  );

  /** Tells everyone which space we are in, so we are drawn there and nowhere else. */
  const sendZone = useCallback(
    (zone: string) => {
      if (localZoneRef.current === zone) return;
      localZoneRef.current = zone;
      roomRef.current?.send('zone', zone);
      updateProximityAudioVolumes();
    },
    [updateProximityAudioVolumes]
  );

  const sendWhisper = useCallback((to: string, text: string) => {
    const clean = text.trim();
    if (!clean || !to) return;
    roomRef.current?.send('whisper', { to, text: clean });
  }, []);

  /** Sends one of the party-game messages (rps_*, ladder_*, party_sync). */
  const sendPartyGame = useCallback((type: string, payload: unknown = null) => {
    roomRef.current?.send(type, payload);
  }, []);

  /** Call after signing in while connected, so the room learns which account this is. */
  const identify = useCallback(() => {
    const token = getDeviceToken();
    if (token) roomRef.current?.send('identify', token);
  }, []);

  /** Asks the server for the stored conversation with that player (if both are signed in). */
  const requestWhisperHistory = useCallback((withSessionId: string) => {
    roomRef.current?.send('whisper_history', withSessionId);
  }, []);

  const sendChat = useCallback(
    (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      if (roomRef.current && connected) {
        roomRef.current.send('chat', clean);
      } else {
        const entry: ChatMessage = {
          id: `local-${Date.now()}`,
          sessionId: selfId,
          nickname: profile.nickname,
          text: clean,
          timestamp: Date.now()
        };
        setChatMessages((prev) => [...prev.slice(-49), entry]);
        showBubble(selfId, clean);
      }
    },
    [connected, profile.nickname, selfId, showBubble]
  );

  const sendEmoji = useCallback(
    (emoji: string) => {
      if (roomRef.current && connected) {
        roomRef.current.send('emoji', emoji);
      } else {
        showEmoji(selfId, emoji);
      }
    },
    [connected, selfId, showEmoji]
  );

  const sendDrink = useCallback((nextDrink: string) => {
    setDrinkState(nextDrink);
    drinkRef.current = nextDrink;
    roomRef.current?.send('drink', nextDrink);
  }, []);

  const toggleMic = useCallback(async () => {
    setVoiceError('');
    if (micOn) {
      // Only stop sending. The connections stay open so friends who still talk remain audible.
      for (const pc of peersRef.current.values()) {
        for (const sender of pc.getSenders()) {
          if (sender.track) void sender.replaceTrack(null).catch(() => {});
        }
      }
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      roomRef.current?.send('voice_status', false);
      setMicOn(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('이 브라우저는 마이크 음성 채팅을 지원하지 않습니다.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      setMicOn(true);
      roomRef.current?.send('voice_status', true);

      const room = roomRef.current;
      if (room) {
        // Offers are produced by each connection's onnegotiationneeded handler
        for (const remote of remotePlayersRef.current) {
          attachLocalTracks(createPeerConnection(remote.id, room));
        }
      }
    } catch {
      setVoiceError('마이크 권한이 허용되지 않았거나 장치를 찾을 수 없습니다.');
    }
  }, [attachLocalTracks, createPeerConnection, micOn]);

  const rollDice = useCallback(() => {
    if (roomRef.current && connected) {
      roomRef.current.send('roll_dice', null);
    } else {
      const value = Math.floor(Math.random() * 6) + 1;
      const ev: DiceRollEvent = {
        sessionId: selfId,
        nickname: profile.nickname,
        value,
        timestamp: Date.now()
      };
      setLastDiceRoll(ev);
      showBubble(selfId, `🎲 주사위 ${value}!`);
    }
  }, [connected, profile.nickname, selfId, showBubble]);

  const startOxQuiz = useCallback(
    (question: string) => {
      if (roomRef.current && connected) {
        roomRef.current.send('ox_start', question);
      } else {
        setOxQuestion(question.trim());
        setSelfOxVote('');
      }
    },
    [connected]
  );

  const voteOx = useCallback(
    (choice: 'O' | 'X') => {
      setSelfOxVote(choice);
      showBubble(selfId, choice === 'O' ? '⭕ O 선택!' : '❌ X 선택!');
      if (roomRef.current && connected) {
        roomRef.current.send('ox_vote', choice);
      }
    },
    [connected, selfId, showBubble]
  );

  const sendDoodleStroke = useCallback(
    (stroke: DoodleStroke) => {
      if (roomRef.current && connected) {
        roomRef.current.send('doodle_stroke', stroke);
      } else {
        setDoodleStrokes((prev) => [...prev.slice(-800), stroke]);
      }
    },
    [connected]
  );

  const clearDoodleBoard = useCallback(() => {
    if (roomRef.current && connected) {
      roomRef.current.send('doodle_clear', null);
    } else {
      setDoodleStrokes([]);
    }
  }, [connected]);

  const setSharedVideo = useCallback(
    (rawUrlOrId: string) => {
      const id = rawUrlOrId.trim() === '' ? '' : (extractYoutubeIdClient(rawUrlOrId) ?? '');
      if (roomRef.current && connected) {
        roomRef.current.send('shared_screen', id);
      } else {
        setSharedVideoId(id);
      }
    },
    [connected]
  );

  const addKaraokeSong = useCallback(
    (song: { title: string; artist: string; youtubeUrl: string; keyOffset: number }) => {
      if (roomRef.current && connected) {
        roomRef.current.send('karaoke_add', song);
      } else {
        const item: KaraokeQueueItem = {
          id: `local-kq-${Date.now()}`,
          title: song.title,
          artist: song.artist || '미상',
          youtubeUrl: song.youtubeUrl,
          requestedBy: profile.nickname,
          keyOffset: song.keyOffset
        };
        setKaraokeCurrent((cur) => {
          if (!cur) return item;
          setKaraokeQueue((q) => [...q, item]);
          return cur;
        });
      }
    },
    [connected, profile.nickname]
  );

  const removeKaraokeSong = useCallback(
    (id: string) => {
      if (roomRef.current && connected) {
        roomRef.current.send('karaoke_remove', id);
      } else {
        setKaraokeQueue((q) => q.filter((item) => item.id !== id));
      }
    },
    [connected]
  );

  const nextKaraokeSong = useCallback(() => {
    if (roomRef.current && connected) {
      roomRef.current.send('karaoke_next', null);
    } else {
      setKaraokeQueue((q) => {
        const [first, ...rest] = q;
        setKaraokeCurrent(first ?? null);
        return rest;
      });
    }
  }, [connected]);

  return {
    roomCode,
    connected,
    selfId,
    remotePlayers,
    /** Always-current players including positions; read it inside animation frames. */
    remotePlayersRef,
    whisperThreads,
    whisperRecorded,
    lastWhisper,
    sendWhisper,
    requestWhisperHistory,
    identify,
    rpsGame,
    ladderGame,
    sendPartyGame,
    chatMessages,
    bubbles,
    emojis,
    micOn,
    voiceError,
    drink,
    karaokeCurrent,
    karaokeQueue,
    oxQuestion,
    selfOxVote,
    sharedVideoId,
    lastDiceRoll,
    doodleStrokes,
    sendMove,
    sendZone,
    sendPose,
    sendChat,
    sendEmoji,
    sendDrink,
    toggleMic,
    rollDice,
    startOxQuiz,
    voteOx,
    sendDoodleStroke,
    clearDoodleBoard,
    setSharedVideo,
    addKaraokeSong,
    removeKaraokeSong,
    nextKaraokeSong
  };
}
