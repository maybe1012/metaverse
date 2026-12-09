import { PrismaClient } from '@prisma/client';
import { sanitizeNickname } from './rooms/townUtils.js';

export const prisma = new PrismaClient();

export interface ProfileInput {
  userId?: string;
  nickname?: string;
  bio?: string;
  avatarColor?: string;
  accessory?: string;
  appearanceJson?: string;
}

const VALID_HEX = /^#[0-9a-fA-F]{6}$/;

export function sanitizeHexColor(raw: unknown, fallback = '#FF9EBB'): string {
  if (typeof raw !== 'string') return fallback;
  return VALID_HEX.test(raw.trim()) ? raw.trim() : fallback;
}

export function sanitizeId(raw: unknown): string {
  if (typeof raw !== 'string') return 'default-mellow-user';
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length > 0 ? cleaned : 'default-mellow-user';
}

export async function ensureUserProfile(input: ProfileInput) {
  const id = sanitizeId(input.userId);
  const nickname = sanitizeNickname(input.nickname);
  const bio = typeof input.bio === 'string' ? input.bio.trim().slice(0, 60) : '';
  const avatarColor = sanitizeHexColor(input.avatarColor);
  const accessory =
    typeof input.accessory === 'string' && input.accessory.trim().length > 0
      ? input.accessory.trim().slice(0, 24)
      : 'ribbon';
  const appearanceJson =
    typeof input.appearanceJson === 'string' ? input.appearanceJson.trim().slice(0, 512) : '';

  return prisma.userProfile.upsert({
    where: { id },
    create: { id, nickname, bio, avatarColor, accessory, appearanceJson },
    update: {
      ...(input.nickname ? { nickname } : {}),
      ...(input.bio !== undefined ? { bio } : {}),
      ...(input.avatarColor ? { avatarColor } : {}),
      ...(input.accessory ? { accessory } : {}),
      ...(input.appearanceJson !== undefined ? { appearanceJson } : {})
    }
  });
}
