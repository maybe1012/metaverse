import { Router, type Request, type Response } from 'express';
import { prisma, sanitizeHexColor } from '../db.js';
import { sanitizeNickname } from '../rooms/townUtils.js';
import {
  generateDeviceToken,
  hashDeviceToken,
  hashSecret,
  normalizeHintAnswer,
  normalizeLoginId,
  validatePassword,
  verifySecret
} from '../services/authService.js';
import { createAttemptLimiter } from '../services/attemptLimiter.js';

export interface AuthUserRecord {
  id: string;
  loginId: string | null;
  passwordHash: string;
  hintQuestion: string;
  hintAnswerHash: string;
  nickname: string;
  bio: string;
  avatarColor: string;
  accessory: string;
  appearanceJson: string;
}

export interface AuthRepository {
  findUserByLoginId(loginId: string): Promise<AuthUserRecord | null>;
  findUsersByNickname(nickname: string): Promise<AuthUserRecord[]>;
  createUser(input: {
    loginId: string;
    passwordHash: string;
    hintQuestion: string;
    hintAnswerHash: string;
    nickname: string;
    bio: string;
    avatarColor: string;
    accessory: string;
    appearanceJson: string;
  }): Promise<AuthUserRecord>;
  updateUserPassword(userId: string, passwordHash: string): Promise<AuthUserRecord>;
  createDeviceSession(userId: string, tokenHash: string, deviceId: string): Promise<void>;
  findUserBySessionTokenHash(tokenHash: string): Promise<AuthUserRecord | null>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
  /** Optional: drops every device session of a user (used after a password reset). */
  deleteSessionsByUserId?(userId: string): Promise<void>;
}

/** Device sessions unused for this long are treated as expired. */
export const SESSION_IDLE_TTL_MS = 90 * 24 * 60 * 60 * 1000;
/** `lastSeen` is refreshed at most this often so API calls do not write on every request. */
const SESSION_TOUCH_INTERVAL_MS = 10 * 60 * 1000;

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

function toPublicProfile(user: AuthUserRecord) {
  return {
    id: user.id,
    loginId: user.loginId,
    nickname: user.nickname,
    bio: user.bio,
    avatarColor: user.avatarColor,
    accessory: user.accessory,
    appearanceJson: user.appearanceJson
  };
}

export const prismaAuthRepo: AuthRepository = {
  findUserByLoginId(loginId) {
    return prisma.userProfile.findUnique({ where: { loginId } });
  },
  findUsersByNickname(nickname) {
    return prisma.userProfile.findMany({
      where: {
        nickname,
        loginId: { not: null }
      },
      take: 20
    });
  },
  createUser(input) {
    return prisma.userProfile.create({ data: input });
  },
  updateUserPassword(userId, passwordHash) {
    return prisma.userProfile.update({
      where: { id: userId },
      data: { passwordHash }
    });
  },
  async createDeviceSession(userId, tokenHash, deviceId) {
    await prisma.deviceSession.create({
      data: { userId, tokenHash, deviceId }
    });
  },
  async findUserBySessionTokenHash(tokenHash) {
    const session = await prisma.deviceSession.findUnique({
      where: { tokenHash },
      include: { user: true }
    });
    if (!session) return null;
    const idleMs = Date.now() - session.lastSeen.getTime();
    if (idleMs > SESSION_IDLE_TTL_MS) {
      await prisma.deviceSession.deleteMany({ where: { id: session.id } }).catch(() => {});
      return null;
    }
    if (idleMs > SESSION_TOUCH_INTERVAL_MS) {
      await prisma.deviceSession
        .update({
          where: { id: session.id },
          data: { lastSeen: new Date() }
        })
        .catch(() => {});
    }
    return session.user;
  },
  async deleteSessionByTokenHash(tokenHash) {
    await prisma.deviceSession.deleteMany({ where: { tokenHash } });
  },
  async deleteSessionsByUserId(userId) {
    await prisma.deviceSession.deleteMany({ where: { userId } });
  }
};

function sanitizeAccessory(raw: unknown): string {
  if (typeof raw !== 'string') return 'ribbon';
  const cleaned = raw.trim().slice(0, 24);
  return cleaned || 'ribbon';
}

function sanitizeBio(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, 60);
}

function sanitizeAppearanceJson(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, 512);
}

function extractDeviceToken(req: { body?: unknown; headers?: Record<string, unknown> }): string {
  const authHeader = req.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const body = (req.body ?? {}) as { deviceToken?: unknown };
  return typeof body.deviceToken === 'string' ? body.deviceToken.trim() : '';
}

function clientAddress(req: Request): string {
  // Behind the Cloudflare tunnel every socket comes from 127.0.0.1, so prefer the forwarded address
  const cfIp = req.get('cf-connecting-ip');
  if (cfIp) return cfIp.trim().slice(0, 64);
  const forwarded = req.get('x-forwarded-for');
  if (forwarded) return (forwarded.split(',')[0] ?? '').trim().slice(0, 64);
  return req.ip ?? req.socket.remoteAddress ?? 'unknown';
}

const TOO_MANY_ATTEMPTS_MESSAGE = '시도 횟수가 너무 많습니다. 잠시 후 다시 시도해 주세요.';

export function createAuthRouter(repo: AuthRepository = prismaAuthRepo) {
  const router = Router();

  // Guessing limits: per account (password / hint answer) and per client address (enumeration)
  const accountLimiter = createAttemptLimiter({ maxFailures: 8, windowMs: 10 * 60 * 1000 });
  const addressLimiter = createAttemptLimiter({ maxFailures: 40, windowMs: 10 * 60 * 1000 });

  /** Returns true (and answers 429) when one of the keys is currently blocked. */
  const rejectIfBlocked = (
    res: Response,
    accountKey: string | null,
    addressKey: string
  ): boolean => {
    const wait = Math.max(
      accountKey ? accountLimiter.retryAfterSeconds(accountKey) : 0,
      addressLimiter.retryAfterSeconds(addressKey)
    );
    if (wait <= 0) return false;
    res.setHeader('Retry-After', String(wait));
    res.status(429).json({ error: TOO_MANY_ATTEMPTS_MESSAGE });
    return true;
  };

  router.get('/api/auth/check', async (req, res) => {
    try {
      const check = normalizeLoginId(req.query.loginId);
      if (!check.ok) {
        res.json({ available: false, reason: check.error });
        return;
      }
      const existing = await repo.findUserByLoginId(check.value);
      res.json({
        available: !existing,
        ...(existing ? { reason: '이미 사용 중인 아이디입니다.' } : {})
      });
    } catch (error) {
      console.error('GET /api/auth/check error:', error);
      res.status(500).json({ error: '아이디 확인에 실패했습니다.' });
    }
  });

  router.post('/api/auth/register', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        loginId?: unknown;
        password?: unknown;
        nickname?: unknown;
        hintQuestion?: unknown;
        hintAnswer?: unknown;
        deviceId?: unknown;
        bio?: unknown;
        avatarColor?: unknown;
        accessory?: unknown;
        appearanceJson?: unknown;
      };

      const idCheck = normalizeLoginId(body.loginId);
      if (!idCheck.ok) {
        res.status(400).json({ error: idCheck.error });
        return;
      }

      const pwCheck = validatePassword(body.password);
      if (!pwCheck.ok) {
        res.status(400).json({ error: pwCheck.error });
        return;
      }

      const hintQuestion = typeof body.hintQuestion === 'string' ? body.hintQuestion.trim().slice(0, 80) : '';
      const hintAnswer = normalizeHintAnswer(body.hintAnswer);
      if (!hintQuestion || !hintAnswer) {
        res.status(400).json({ error: '아이디/비밀번호 찾기용 힌트 질문과 답변을 입력해 주세요.' });
        return;
      }

      const existing = await repo.findUserByLoginId(idCheck.value);
      if (existing) {
        res.status(409).json({ error: '이미 사용 중인 아이디입니다.' });
        return;
      }

      let user: AuthUserRecord;
      try {
        user = await repo.createUser({
          loginId: idCheck.value,
          passwordHash: hashSecret(pwCheck.value),
          hintQuestion,
          hintAnswerHash: hashSecret(hintAnswer),
          nickname: sanitizeNickname(body.nickname),
          bio: sanitizeBio(body.bio),
          avatarColor: sanitizeHexColor(body.avatarColor),
          accessory: sanitizeAccessory(body.accessory),
          appearanceJson: sanitizeAppearanceJson(body.appearanceJson)
        });
      } catch (createError) {
        // Two sign-ups with the same id at the same moment: the second one loses on the unique index
        if (isUniqueConstraintError(createError)) {
          res.status(409).json({ error: '이미 사용 중인 아이디입니다.' });
          return;
        }
        throw createError;
      }

      const deviceToken = generateDeviceToken();
      const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim().slice(0, 64) : '';
      await repo.createDeviceSession(user.id, hashDeviceToken(deviceToken), deviceId);

      res.status(201).json({
        profile: toPublicProfile(user),
        deviceToken
      });
    } catch (error) {
      console.error('POST /api/auth/register error:', error);
      res.status(500).json({ error: '회원가입 처리에 실패했습니다.' });
    }
  });

  router.post('/api/auth/login', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        loginId?: unknown;
        password?: unknown;
        deviceId?: unknown;
      };
      const idCheck = normalizeLoginId(body.loginId);
      if (!idCheck.ok) {
        res.status(400).json({ error: idCheck.error });
        return;
      }
      const pwCheck = validatePassword(body.password);
      if (!pwCheck.ok) {
        res.status(400).json({ error: pwCheck.error });
        return;
      }

      const accountKey = `login:${idCheck.value}`;
      const addressKey = `addr:${clientAddress(req)}`;
      if (rejectIfBlocked(res, accountKey, addressKey)) return;

      const user = await repo.findUserByLoginId(idCheck.value);
      if (!user || !verifySecret(pwCheck.value, user.passwordHash)) {
        accountLimiter.recordFailure(accountKey);
        addressLimiter.recordFailure(addressKey);
        res.status(401).json({ error: '아이디 또는 비밀번호가 일치하지 않습니다.' });
        return;
      }
      accountLimiter.reset(accountKey);

      const deviceToken = generateDeviceToken();
      const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim().slice(0, 64) : '';
      await repo.createDeviceSession(user.id, hashDeviceToken(deviceToken), deviceId);

      res.json({
        profile: toPublicProfile(user),
        deviceToken
      });
    } catch (error) {
      console.error('POST /api/auth/login error:', error);
      res.status(500).json({ error: '로그인에 실패했습니다.' });
    }
  });

  router.post('/api/auth/session', async (req, res) => {
    try {
      const token = extractDeviceToken(req);
      if (!token) {
        res.status(401).json({ authenticated: false, error: '저장된 세션이 없습니다.' });
        return;
      }
      const user = await repo.findUserBySessionTokenHash(hashDeviceToken(token));
      if (!user) {
        res.status(401).json({ authenticated: false, error: '세션이 만료되었거나 유효하지 않습니다.' });
        return;
      }
      res.json({
        authenticated: true,
        profile: toPublicProfile(user)
      });
    } catch (error) {
      console.error('POST /api/auth/session error:', error);
      res.status(500).json({ error: '자동 로그인 확인에 실패했습니다.' });
    }
  });

  router.post('/api/auth/logout', async (req, res) => {
    try {
      const token = extractDeviceToken(req);
      if (token) {
        await repo.deleteSessionByTokenHash(hashDeviceToken(token));
      }
      res.json({ ok: true });
    } catch (error) {
      console.error('POST /api/auth/logout error:', error);
      res.status(500).json({ error: '로그아웃 처리에 실패했습니다.' });
    }
  });

  router.post('/api/auth/find-id', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        nickname?: unknown;
        hintQuestion?: unknown;
        hintAnswer?: unknown;
      };
      const nickname = typeof body.nickname === 'string' ? body.nickname.trim() : '';
      const hintQuestion = typeof body.hintQuestion === 'string' ? body.hintQuestion.trim() : '';
      const hintAnswer = normalizeHintAnswer(body.hintAnswer);

      if (!nickname || !hintQuestion || !hintAnswer) {
        res.status(400).json({ error: '닉네임, 힌트 질문, 답변을 모두 입력해 주세요.' });
        return;
      }

      const addressKey = `addr:${clientAddress(req)}`;
      const accountKey = `find:${nickname.slice(0, 32)}`;
      if (rejectIfBlocked(res, accountKey, addressKey)) return;

      const candidates = await repo.findUsersByNickname(nickname);
      const matched = candidates.find(
        (u) =>
          u.loginId &&
          u.hintQuestion === hintQuestion &&
          verifySecret(hintAnswer, u.hintAnswerHash)
      );

      if (!matched || !matched.loginId) {
        accountLimiter.recordFailure(accountKey);
        addressLimiter.recordFailure(addressKey);
        res.status(404).json({ error: '일치하는 계정을 찾을 수 없습니다.' });
        return;
      }

      res.json({ loginId: matched.loginId });
    } catch (error) {
      console.error('POST /api/auth/find-id error:', error);
      res.status(500).json({ error: '아이디 찾기에 실패했습니다.' });
    }
  });

  router.post('/api/auth/hint-question', async (req, res) => {
    try {
      const body = (req.body ?? {}) as { loginId?: unknown };
      const idCheck = normalizeLoginId(body.loginId);
      if (!idCheck.ok) {
        res.status(400).json({ error: idCheck.error });
        return;
      }
      const addressKey = `addr:${clientAddress(req)}`;
      if (rejectIfBlocked(res, null, addressKey)) return;

      const user = await repo.findUserByLoginId(idCheck.value);
      if (!user || !user.hintQuestion) {
        // Unknown ids count as failures so the endpoint cannot be used to enumerate accounts quickly
        addressLimiter.recordFailure(addressKey);
        res.status(404).json({ error: '해당 아이디의 힌트 정보를 찾을 수 없습니다.' });
        return;
      }
      res.json({ loginId: user.loginId, hintQuestion: user.hintQuestion });
    } catch (error) {
      console.error('POST /api/auth/hint-question error:', error);
      res.status(500).json({ error: '힌트 질문 조회에 실패했습니다.' });
    }
  });

  router.post('/api/auth/reset-password', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        loginId?: unknown;
        hintAnswer?: unknown;
        newPassword?: unknown;
        deviceId?: unknown;
      };
      const idCheck = normalizeLoginId(body.loginId);
      if (!idCheck.ok) {
        res.status(400).json({ error: idCheck.error });
        return;
      }
      const pwCheck = validatePassword(body.newPassword);
      if (!pwCheck.ok) {
        res.status(400).json({ error: pwCheck.error });
        return;
      }
      const hintAnswer = normalizeHintAnswer(body.hintAnswer);
      if (!hintAnswer) {
        res.status(400).json({ error: '힌트 답변을 입력해 주세요.' });
        return;
      }

      const accountKey = `reset:${idCheck.value}`;
      const addressKey = `addr:${clientAddress(req)}`;
      if (rejectIfBlocked(res, accountKey, addressKey)) return;

      const user = await repo.findUserByLoginId(idCheck.value);
      if (!user || !verifySecret(hintAnswer, user.hintAnswerHash)) {
        accountLimiter.recordFailure(accountKey);
        addressLimiter.recordFailure(addressKey);
        res.status(401).json({ error: '아이디 또는 힌트 답변이 일치하지 않습니다.' });
        return;
      }
      accountLimiter.reset(accountKey);
      accountLimiter.reset(`login:${idCheck.value}`);

      const updated = await repo.updateUserPassword(user.id, hashSecret(pwCheck.value));
      // The old password may be known to someone else: sign every existing device out
      await repo.deleteSessionsByUserId?.(updated.id);
      const deviceToken = generateDeviceToken();
      const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim().slice(0, 64) : '';
      await repo.createDeviceSession(updated.id, hashDeviceToken(deviceToken), deviceId);

      res.json({
        ok: true,
        profile: toPublicProfile(updated),
        deviceToken
      });
    } catch (error) {
      console.error('POST /api/auth/reset-password error:', error);
      res.status(500).json({ error: '비밀번호 재설정에 실패했습니다.' });
    }
  });

  return router;
}
