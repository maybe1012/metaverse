import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Client, type Room } from 'colyseus.js';
import type { AccessoryType, AvatarProfile, BackGearType } from '../components/three/PastelAvatar';
import { computeProximityVolume } from '../world/movementMath';
import { encodeAppearance, parseAppearance, WS_URL } from './api';

export interface RemotePlayer {
  id: string;
  nickname: string;
  avatarColor: string;
  accessory: AccessoryType;
  hairColor?: string;
  bottomColor?: string;
  shoeColor?: string;
  eyeColor?: string;
  backGear?: BackGearType;
  statusBadge: string;
  drink: string;
  oxVote: string;
  voiceActive: boolean;
  x: number;
  z: number;
  rotationY: number;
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

export interface DiceRollEvent {
  sessionId: string;
  nickname: string;
  value: number;
  timestamp: number;
}

interface RawPlayerState extends Omit<RemotePlayer, 'hairColor' | 'bottomColor' | 'shoeColor' | 'eyeColor' | 'backGear'> {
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
  const localPosRef = useRef<{ x: number; z: number }>({ x: 0, z: 3.2 });
  const lastMoveSentRef = useRef(0);

  const [connected, setConnected] = useState(false);
  const [selfId, setSelfId] = useState<string>('local-self');
  const [remotePlayers, setRemotePlayers] = useState<RemotePlayer[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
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
        audioEl.volume = computeProximityVolume(x, z, remote.x, remote.z);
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

  const createPeerConnection = useCallback(
    (targetId: string, room: Room<RawTownState>) => {
      const existing = peersRef.current.get(targetId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
      });

      if (localStreamRef.current) {
        for (const track of localStreamRef.current.getTracks()) {
          pc.addTrack(track, localStreamRef.current);
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          room.send('rtc_ice', { targetId, candidate: event.candidate.toJSON() });
        }
      };

      pc.ontrack = (event) => {
        const [stream] = event.streams;
        if (!stream) return;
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
    let cancelled = false;
    const client = new Client(WS_URL);

    client
      .joinOrCreate<RawTownState>('town', {
        roomCode,
        nickname: profile.nickname,
        avatarColor: profile.color,
        accessory: profile.accessory,
        appearanceJson: encodeAppearance(profile),
        statusBadge: profile.statusBadge
      })
      .then((room) => {
        if (cancelled) {
          void room.leave();
          return;
        }
        roomRef.current = room;
        setConnected(true);
        setSelfId(room.sessionId);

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
                rotationY: p.rotationY
              });
            }
          });
          remotePlayersRef.current = others;
          setRemotePlayers(others);
          updateProximityAudioVolumes();

          setOxQuestion(state.oxQuestion || '');
          setSharedVideoId(state.sharedVideoId || '');

          if (state.karaokeCurrent && state.karaokeCurrent.id) {
            setKaraokeCurrent({ ...state.karaokeCurrent });
          } else {
            setKaraokeCurrent(null);
          }
          if (state.karaokeQueue) {
            setKaraokeQueue(Array.from(state.karaokeQueue, (item) => ({ ...item })));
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
              await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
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
              if (pc) {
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
          setConnected(false);
        });
      })
      .catch(() => {
        setConnected(false);
      });

    const activePeers = peersRef.current;
    const activeAudios = remoteAudioRefs.current;

    return () => {
      cancelled = true;
      for (const pc of activePeers.values()) {
        pc.close();
      }
      activePeers.clear();
      for (const audioEl of activeAudios.values()) {
        audioEl.srcObject = null;
        audioEl.remove();
      }
      activeAudios.clear();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      void roomRef.current?.leave();
      roomRef.current = null;
    };
    // Connect once per roomCode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomCode]);

  useEffect(() => {
    const appearanceJson = JSON.stringify({
      hairColor: profile.hairColor,
      bottomColor: profile.bottomColor,
      shoeColor: profile.shoeColor,
      eyeColor: profile.eyeColor,
      backGear: profile.backGear
    });
    roomRef.current?.send('profile', {
      nickname: profile.nickname,
      avatarColor: profile.color,
      accessory: profile.accessory,
      appearanceJson
    });
  }, [
    profile.nickname,
    profile.color,
    profile.accessory,
    profile.hairColor,
    profile.bottomColor,
    profile.shoeColor,
    profile.eyeColor,
    profile.backGear
  ]);

  useEffect(() => {
    if (profile.statusBadge !== undefined) {
      roomRef.current?.send('status', profile.statusBadge);
    }
  }, [profile.statusBadge]);

  const sendMove = useCallback(
    (x: number, z: number, rotationY: number) => {
      localPosRef.current = { x, z };
      updateProximityAudioVolumes();
      const now = performance.now();
      if (now - lastMoveSentRef.current < 55) return;
      lastMoveSentRef.current = now;
      roomRef.current?.send('move', { x, z, rotationY });
    },
    [updateProximityAudioVolumes]
  );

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
    roomRef.current?.send('drink', nextDrink);
  }, []);

  const toggleMic = useCallback(async () => {
    setVoiceError('');
    if (micOn) {
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      for (const peerId of Array.from(peersRef.current.keys())) {
        cleanupPeer(peerId);
      }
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
        for (const remote of remotePlayers) {
          const pc = createPeerConnection(remote.id, room);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          room.send('rtc_offer', { targetId: remote.id, sdp: offer });
        }
      }
    } catch {
      setVoiceError('마이크 권한이 허용되지 않았거나 장치를 찾을 수 없습니다.');
    }
  }, [cleanupPeer, createPeerConnection, micOn, remotePlayers]);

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
