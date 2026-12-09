import type {
  AccessoryType,
  AvatarProfile,
  BackGearType,
  OutfitType,
  CharacterType
} from '../components/three/PastelAvatar';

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
const DEVICE_ID_KEY = 'mellowtown:deviceId';
const DEVICE_TOKEN_KEY = 'mellowtown:deviceToken';
const PROFILE_KEY = 'mellowtown:profile';

export interface ServerUserProfile {
  id: string;
  loginId: string | null;
  nickname: string;
  bio: string;
  avatarColor: string;
  accessory: string;
  appearanceJson: string;
}

export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing && existing.length > 0) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev-${Math.random().toString(36).slice(2, 12)}-${Date.now().toString(36)}`;
    localStorage.setItem(DEVICE_ID_KEY, generated);
    return generated;
  } catch {
    return 'browser-device-fallback';
  }
}

export function getDeviceToken(): string {
  try {
    return localStorage.getItem(DEVICE_TOKEN_KEY) ?? '';
  } catch {
    return '';
  }
}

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
    characterType: 'girl',
    nickname: '멜로우',
    color: '#FF9EBB',
    skinColor: '#EED0BE',
    hairColor: '#5B3D32',
    bottomColor: '#3B526B',
    shoeColor: '#5C4033',
    eyeColor: '#3B82F6',
    auraColor: '#FF9EBB',
    accessory: 'ribbon',
    backGear: 'none',
    outfit: 'none',
    bio: '',
    statusBadge: '✨ 궤도 산책 중'
  };
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AvatarProfile>;
    return {
      characterType: parsed.characterType || fallback.characterType,
      nickname: parsed.nickname || fallback.nickname,
      loginId: parsed.loginId,
      color: parsed.color || fallback.color,
      skinColor: parsed.skinColor || fallback.skinColor,
      hairColor: parsed.hairColor || fallback.hairColor,
      bottomColor: parsed.bottomColor || fallback.bottomColor,
      shoeColor: parsed.shoeColor || fallback.shoeColor,
      eyeColor: parsed.eyeColor || fallback.eyeColor,
      auraColor: parsed.auraColor || parsed.color || fallback.auraColor,
      accessory: parsed.accessory || fallback.accessory,
      backGear: parsed.backGear || fallback.backGear,
      outfit: parsed.outfit || fallback.outfit,
      bio: parsed.bio ?? '',
      statusBadge: parsed.statusBadge || fallback.statusBadge
    };
  } catch {
    return fallback;
  }
}

export function encodeAppearance(profile: AvatarProfile): string {
  return JSON.stringify({
    characterType: profile.characterType ?? 'girl',
    skinColor: profile.skinColor,
    hairColor: profile.hairColor,
    bottomColor: profile.bottomColor,
    shoeColor: profile.shoeColor,
    eyeColor: profile.eyeColor,
    auraColor: profile.auraColor,
    backGear: profile.backGear,
    ...(profile.outfit && profile.outfit !== 'none' ? { outfit: profile.outfit } : {}),
    bio: profile.bio ?? ''
  });
}

export function parseAppearance(raw: unknown): Partial<AvatarProfile> {
  if (typeof raw !== 'string' || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      ...(typeof parsed.characterType === 'string'
        ? { characterType: parsed.characterType as CharacterType }
        : {}),
      ...(typeof parsed.skinColor === 'string' ? { skinColor: parsed.skinColor } : {}),
      ...(typeof parsed.hairColor === 'string' ? { hairColor: parsed.hairColor } : {}),
      ...(typeof parsed.bottomColor === 'string' ? { bottomColor: parsed.bottomColor } : {}),
      ...(typeof parsed.shoeColor === 'string' ? { shoeColor: parsed.shoeColor } : {}),
      ...(typeof parsed.eyeColor === 'string' ? { eyeColor: parsed.eyeColor } : {}),
      ...(typeof parsed.auraColor === 'string' ? { auraColor: parsed.auraColor } : {}),
      ...(typeof parsed.backGear === 'string' ? { backGear: parsed.backGear as BackGearType } : {}),
      // A profile saved without an outfit means "plain clothes", not "keep the previous outfit"
      outfit: typeof parsed.outfit === 'string' ? (parsed.outfit as OutfitType) : 'none',
      ...(typeof parsed.bio === 'string' ? { bio: parsed.bio } : {})
    };
  } catch {
    return {};
  }
}

export function toAvatarProfileFromServer(serverProfile: ServerUserProfile): AvatarProfile {
  const appearance = parseAppearance(serverProfile.appearanceJson);
  const current = getStoredAvatarProfile();
  return {
    ...current,
    characterType: appearance.characterType ?? current.characterType ?? 'girl',
    nickname: serverProfile.nickname,
    loginId: serverProfile.loginId ?? undefined,
    bio: serverProfile.bio || appearance.bio || '',
    color: serverProfile.avatarColor || current.color,
    accessory: (serverProfile.accessory as AccessoryType) || current.accessory,
    skinColor: appearance.skinColor ?? current.skinColor,
    hairColor: appearance.hairColor ?? current.hairColor,
    bottomColor: appearance.bottomColor ?? current.bottomColor,
    shoeColor: appearance.shoeColor ?? current.shoeColor,
    eyeColor: appearance.eyeColor ?? current.eyeColor,
    auraColor: appearance.auraColor ?? serverProfile.avatarColor ?? current.auraColor,
    backGear: appearance.backGear ?? current.backGear,
    outfit: appearance.outfit ?? current.outfit ?? 'none'
  };
}

export function saveStoredAvatarProfile(profile: AvatarProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function saveAuthSession(serverProfile: ServerUserProfile, deviceToken?: string): AvatarProfile {
  const mapped = toAvatarProfileFromServer(serverProfile);
  try {
    localStorage.setItem(USER_ID_KEY, serverProfile.id);
    if (deviceToken) {
      localStorage.setItem(DEVICE_TOKEN_KEY, deviceToken);
    }
    saveStoredAvatarProfile(mapped);
  } catch {
    // ignore storage errors
  }
  return mapped;
}

export function clearAuthSession(): void {
  try {
    localStorage.removeItem(DEVICE_TOKEN_KEY);
    localStorage.removeItem(USER_ID_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  // Personal-data APIs identify the user by this device token, never by a userId field
  const deviceToken = getDeviceToken();
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(deviceToken ? { Authorization: `Bearer ${deviceToken}` } : {}),
      ...(init?.headers ?? {})
    }
  });
  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(payload.error || `요청 실패 (${response.status})`);
  }
  return payload;
}

export async function restoreDeviceSession(): Promise<{
  authenticated: boolean;
  profile?: AvatarProfile;
}> {
  const deviceToken = getDeviceToken();
  if (!deviceToken) return { authenticated: false };
  try {
    const res = await apiRequest<{ authenticated: boolean; profile: ServerUserProfile }>(
      '/api/auth/session',
      {
        method: 'POST',
        body: JSON.stringify({ deviceToken })
      }
    );
    if (!res.authenticated || !res.profile) return { authenticated: false };
    return {
      authenticated: true,
      profile: saveAuthSession(res.profile)
    };
  } catch {
    return { authenticated: false };
  }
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
