export const WORLD_BOUND = 24;

export function clampCoord(value: number, bound = WORLD_BOUND): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-bound, Math.min(bound, value));
}

export function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return '멜로우친구';
  const trimmed = raw.trim().slice(0, 16);
  return trimmed.length > 0 ? trimmed : '멜로우친구';
}

export function sanitizeChatText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, 200);
}
