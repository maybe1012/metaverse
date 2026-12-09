import type { AvatarProfile, BackGearType } from '../components/three/PastelAvatar';

function resolveDefaultApiUrl(): string {
  const configured = import.meta.env.VITE_API_URL?.trim();
  if (configured) return configured;
  if (import.meta.env.PROD && typeof window !== 'undefined') {
    return window.location.origin;
  }
  return 'http://localhost:3001';
}

function resolveDefaultWsUrl(): string {
  const configured = import.meta.env.VITE_WS_URL?.trim();
  if (configured) return configured;
  if (import.meta.env.PROD && typeof window !== 'undefined') {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}`;
  }
  return 'ws://localhost:3001';
}

export const API_URL = resolveDefaultApiUrl();
export const WS_URL = resolveDefaultWsUrl();

const USER_ID_KEY = 'mellowtown:userId';
const PROFILE_KEY = 'mellowtown:profile';

export function getUserId(): string {
  try {
    const existing = localStorage.getItem(USER_ID_KEY);
    if (existing && existing.length > 0) return existing;
    const generated = `mellow-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(USER_ID_KEY, generated);
    return generated;
  } catch {
    return 'default-mellow-user';
  }
}

export function getStoredAvatarProfile(): AvatarProfile {
  const fallback: AvatarProfile = {
    nickname: '멜로우',
    color: '#FF9EBB',
    hairColor: '#5B3D32',
    bottomColor: '#3B526B',
    shoeColor: '#5C4033',
    eyeColor: '#3B82F6',
    accessory: 'ribbon',
    backGear: 'none',
    statusBadge: '✨ 궤도 산책 중'
  };
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AvatarProfile>;
    return {
      nickname: parsed.nickname || fallback.nickname,
      color: parsed.color || fallback.color,
      hairColor: parsed.hairColor || fallback.hairColor,
      bottomColor: parsed.bottomColor || fallback.bottomColor,
      shoeColor: parsed.shoeColor || fallback.shoeColor,
      eyeColor: parsed.eyeColor || fallback.eyeColor,
      accessory: parsed.accessory || fallback.accessory,
      backGear: parsed.backGear || fallback.backGear,
      statusBadge: parsed.statusBadge || fallback.statusBadge
    };
  } catch {
    return fallback;
  }
}

export function encodeAppearance(profile: AvatarProfile): string {
  return JSON.stringify({
    hairColor: profile.hairColor,
    bottomColor: profile.bottomColor,
    shoeColor: profile.shoeColor,
    eyeColor: profile.eyeColor,
    backGear: profile.backGear
  });
}

export function parseAppearance(raw: unknown): Partial<AvatarProfile> {
  if (typeof raw !== 'string' || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      ...(typeof parsed.hairColor === 'string' ? { hairColor: parsed.hairColor } : {}),
      ...(typeof parsed.bottomColor === 'string' ? { bottomColor: parsed.bottomColor } : {}),
      ...(typeof parsed.shoeColor === 'string' ? { shoeColor: parsed.shoeColor } : {}),
      ...(typeof parsed.eyeColor === 'string' ? { eyeColor: parsed.eyeColor } : {}),
      ...(typeof parsed.backGear === 'string' ? { backGear: parsed.backGear as BackGearType } : {})
    };
  } catch {
    return {};
  }
}

export function saveStoredAvatarProfile(profile: AvatarProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {})
    }
  });
  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(payload.error || `요청 실패 (${response.status})`);
  }
  return payload;
}

export function formatDurationKo(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hours > 0) return `${hours}시간 ${mins}분`;
  if (mins > 0) return `${mins}분 ${secs}초`;
  return `${secs}초`;
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}
