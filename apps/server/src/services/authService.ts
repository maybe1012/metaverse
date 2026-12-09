import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const HINT_QUESTIONS = [
  '가장 좋아하는 카페 메뉴는?',
  '어릴 적 별명은 무엇인가요?',
  '가장 기억에 남는 여행지는?',
  '가장 아끼는 보물이나 소울 아이템은?',
  '기분 전환할 때 꼭 듣는 노래는?'
] as const;

const LOGIN_ID_PATTERN = /^[a-z0-9가-힣_.-]{4,20}$/;

export function normalizeLoginId(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: '아이디를 입력해 주세요.' };
  }
  const value = raw.trim().toLowerCase();
  if (value.length < 4) {
    return { ok: false, error: '아이디는 최소 4자리 이상이어야 합니다.' };
  }
  if (value.length > 20) {
    return { ok: false, error: '아이디는 20자리 이하로 입력해 주세요.' };
  }
  if (!LOGIN_ID_PATTERN.test(value)) {
    return { ok: false, error: '아이디는 한글, 영문, 숫자, _, -, . 만 사용할 수 있습니다.' };
  }
  return { ok: true, value };
}

export function validatePassword(raw: unknown): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: '비밀번호를 입력해 주세요.' };
  }
  if (raw.length < 4) {
    return { ok: false, error: '비밀번호는 최소 4자리 이상이어야 합니다.' };
  }
  if (raw.length > 64) {
    return { ok: false, error: '비밀번호는 64자리 이하로 입력해 주세요.' };
  }
  if (raw.trim().length === 0) {
    return { ok: false, error: '공백만으로 비밀번호를 만들 수 없습니다.' };
  }
  return { ok: true, value: raw };
}

export function normalizeHintAnswer(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 64);
}

export function hashSecret(plain: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plain, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(plain: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = scryptSync(plain, salt, 32);
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(expected, actual);
}

export function generateDeviceToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashDeviceToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
