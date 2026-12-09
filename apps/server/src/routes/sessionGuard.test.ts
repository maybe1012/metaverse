import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createExpressApp } from '../app.js';
import type { AuthRepository, AuthUserRecord } from './auth.js';
import type { StudyRepository } from './study.js';
import type { ArcadeRepository, ArcadeScoreRecord } from './arcade.js';
import type { StudySessionRecord } from '../services/studyStats.js';

function createMemoryAuthRepo(): AuthRepository {
  const users: AuthUserRecord[] = [];
  const sessions = new Map<string, string>();
  return {
    async findUserByLoginId(loginId) {
      return users.find((u) => u.loginId === loginId) ?? null;
    },
    async findUsersByNickname(nickname) {
      return users.filter((u) => u.nickname === nickname);
    },
    async createUser(input) {
      const record: AuthUserRecord = { id: `user-${users.length + 1}`, ...input };
      users.push(record);
      return record;
    },
    async updateUserPassword(userId, passwordHash) {
      const target = users.find((u) => u.id === userId);
      if (!target) throw new Error('User not found');
      target.passwordHash = passwordHash;
      return target;
    },
    async createDeviceSession(userId, tokenHash) {
      sessions.set(tokenHash, userId);
    },
    async findUserBySessionTokenHash(tokenHash) {
      const userId = sessions.get(tokenHash);
      return users.find((u) => u.id === userId) ?? null;
    },
    async deleteSessionByTokenHash(tokenHash) {
      sessions.delete(tokenHash);
    },
    async deleteSessionsByUserId(userId) {
      for (const [hash, owner] of sessions) {
        if (owner === userId) sessions.delete(hash);
      }
    }
  };
}

function createMemoryStudyRepo(): StudyRepository {
  const store: StudySessionRecord[] = [];
  return {
    async createSession(input) {
      const record: StudySessionRecord = {
        id: `s-${store.length + 1}`,
        userId: input.userId,
        subject: input.subject,
        memo: input.memo,
        durationSeconds: input.durationSeconds,
        focusScore: input.focusScore,
        startedAt: input.startedAt,
        endedAt: input.endedAt
      };
      store.unshift(record);
      return record;
    },
    async listSessions(userId, limit) {
      return store.filter((s) => s.userId === userId).slice(0, limit);
    }
  };
}

function createMemoryArcadeRepo(): ArcadeRepository {
  const scores: ArcadeScoreRecord[] = [];
  return {
    async createScore(input) {
      const record: ArcadeScoreRecord = {
        id: `a-${scores.length + 1}`,
        userId: input.userId,
        nickname: input.nickname ?? '멜로우친구',
        avatarColor: '#FF9EBB',
        score: input.score,
        maxCombo: input.maxCombo,
        enemiesDefeated: input.enemiesDefeated,
        playedAt: new Date()
      };
      scores.push(record);
      return record;
    },
    async getLeaderboard(limit) {
      return [...scores].sort((a, b) => b.score - a.score).slice(0, limit);
    }
  };
}

describe('session guard on personal-data APIs', () => {
  let server: http.Server;
  let baseUrl = '';

  const post = (path: string, body: unknown, token?: string) =>
    fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(body)
    });

  const register = async (loginId: string, nickname: string) => {
    const res = await post('/api/auth/register', {
      loginId,
      password: 'pass1234',
      nickname,
      hintQuestion: '가장 좋아하는 카페 메뉴는?',
      hintAnswer: '딸기 스무디'
    });
    expect(res.status).toBe(201);
    return (await res.json()) as { profile: { id: string }; deviceToken: string };
  };

  beforeAll(async () => {
    const app = createExpressApp({
      authRepo: createMemoryAuthRepo(),
      studyRepo: createMemoryStudyRepo(),
      arcadeRepo: createMemoryArcadeRepo(),
      checkHealth: async () => ({ db: true, redis: false })
    });
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (addr && typeof addr === 'object') {
      baseUrl = `http://127.0.0.1:${addr.port}`;
    }
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('rejects personal-data requests without a valid device token', async () => {
    const paths = [
      '/api/study?userId=user-1',
      '/api/study/stats?userId=user-1',
      '/api/movies/preferences?userId=user-1',
      '/api/movies/recommendations?userId=user-1',
      '/api/karaoke/favorites?userId=user-1'
    ];
    for (const path of paths) {
      const res = await fetch(`${baseUrl}${path}`);
      expect(res.status, path).toBe(401);
    }

    expect((await post('/api/study', { userId: 'user-1', subject: '수학', durationSeconds: 60 })).status).toBe(401);
    expect((await post('/api/arcade/scores', { userId: 'user-1', score: 10 })).status).toBe(401);
    expect((await post('/api/profile', { userId: 'user-1', nickname: '해커' })).status).toBe(401);
    expect(
      (await post('/api/study', { subject: '수학', durationSeconds: 60 }, 'not-a-real-token')).status
    ).toBe(401);

    // Public endpoints stay reachable without logging in
    expect((await fetch(`${baseUrl}/api/arcade/leaderboard`)).status).toBe(200);
    expect((await fetch(`${baseUrl}/api/auth/check?loginId=someone`)).status).toBe(200);
  });

  it('uses the token owner as the user and ignores a userId sent by the browser', async () => {
    const mina = await register('minarose', '미나');
    const yuna = await register('yunasky', '유나');

    // Yuna tries to write into Mina's account by sending Mina's id
    const writeRes = await post(
      '/api/study',
      { userId: mina.profile.id, subject: '영어', durationSeconds: 120 },
      yuna.deviceToken
    );
    expect(writeRes.status).toBe(201);
    const written = (await writeRes.json()) as { session: { userId: string } };
    expect(written.session.userId).toBe(yuna.profile.id);

    const minaList = await fetch(`${baseUrl}/api/study?userId=${yuna.profile.id}`, {
      headers: { Authorization: `Bearer ${mina.deviceToken}` }
    });
    expect(minaList.status).toBe(200);
    expect(((await minaList.json()) as { sessions: unknown[] }).sessions).toHaveLength(0);

    const yunaList = await fetch(`${baseUrl}/api/study`, {
      headers: { Authorization: `Bearer ${yuna.deviceToken}` }
    });
    expect(((await yunaList.json()) as { sessions: unknown[] }).sessions).toHaveLength(1);

    const scoreRes = await post(
      '/api/arcade/scores',
      { userId: mina.profile.id, score: 500 },
      yuna.deviceToken
    );
    expect(scoreRes.status).toBe(201);
    expect(((await scoreRes.json()) as { entry: { userId: string } }).entry.userId).toBe(yuna.profile.id);
  });

  it('never returns password or hint hashes from auth responses', async () => {
    const res = await post('/api/auth/register', {
      loginId: 'secretcheck',
      password: 'pass1234',
      nickname: '비밀',
      hintQuestion: '가장 좋아하는 카페 메뉴는?',
      hintAnswer: '라떼'
    });
    const text = await res.text();
    expect(text).not.toContain('passwordHash');
    expect(text).not.toContain('hintAnswerHash');
  });

  it('signs out every device after a hint-based password reset', async () => {
    const user = await register('resetuser', '리셋');
    const resetRes = await post('/api/auth/reset-password', {
      loginId: 'resetuser',
      hintAnswer: '딸기 스무디',
      newPassword: 'new9999'
    });
    expect(resetRes.status).toBe(200);
    const resetBody = (await resetRes.json()) as { deviceToken: string };

    const oldTokenRes = await fetch(`${baseUrl}/api/study`, {
      headers: { Authorization: `Bearer ${user.deviceToken}` }
    });
    expect(oldTokenRes.status).toBe(401);

    const newTokenRes = await fetch(`${baseUrl}/api/study`, {
      headers: { Authorization: `Bearer ${resetBody.deviceToken}` }
    });
    expect(newTokenRes.status).toBe(200);
  });

  it('slows down password and hint-answer guessing with 429', async () => {
    await register('guessme', '게스');

    let lastStatus = 0;
    for (let i = 0; i < 8; i += 1) {
      lastStatus = (await post('/api/auth/login', { loginId: 'guessme', password: `wrong${i}` })).status;
    }
    expect(lastStatus).toBe(401);

    const blocked = await post('/api/auth/login', { loginId: 'guessme', password: 'pass1234' });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('retry-after'))).toBeGreaterThan(0);

    for (let i = 0; i < 8; i += 1) {
      await post('/api/auth/reset-password', {
        loginId: 'guessme',
        hintAnswer: `추측${i}`,
        newPassword: 'hack1234'
      });
    }
    const blockedReset = await post('/api/auth/reset-password', {
      loginId: 'guessme',
      hintAnswer: '딸기 스무디',
      newPassword: 'hack1234'
    });
    expect(blockedReset.status).toBe(429);
  });
});
