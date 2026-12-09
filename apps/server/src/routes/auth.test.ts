import http from 'node:http';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createAuthRouter, type AuthRepository, type AuthUserRecord } from './auth.js';

function createMemoryAuthRepo(): AuthRepository {
  const users: AuthUserRecord[] = [];
  const sessions = new Map<string, string>(); // tokenHash -> userId

  return {
    async findUserByLoginId(loginId) {
      return users.find((u) => u.loginId === loginId) ?? null;
    },
    async findUsersByNickname(nickname) {
      return users.filter((u) => u.nickname === nickname && u.loginId !== null);
    },
    async createUser(input) {
      const record: AuthUserRecord = {
        id: `user-${users.length + 1}`,
        loginId: input.loginId,
        passwordHash: input.passwordHash,
        hintQuestion: input.hintQuestion,
        hintAnswerHash: input.hintAnswerHash,
        nickname: input.nickname,
        bio: input.bio,
        avatarColor: input.avatarColor,
        accessory: input.accessory,
        appearanceJson: input.appearanceJson
      };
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
      if (!userId) return null;
      return users.find((u) => u.id === userId) ?? null;
    },
    async deleteSessionByTokenHash(tokenHash) {
      sessions.delete(tokenHash);
    }
  };
}

describe('auth API routes', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use(createAuthRouter(createMemoryAuthRepo()));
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

  it('enforces 4+ chars on loginId and password', async () => {
    const shortIdRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'abc',
        password: '1234',
        nickname: '수진',
        hintQuestion: '가장 좋아하는 카페 메뉴는?',
        hintAnswer: '바닐라라떼'
      })
    });
    expect(shortIdRes.status).toBe(400);

    const shortPwRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'sujin01',
        password: '123',
        nickname: '수진',
        hintQuestion: '가장 좋아하는 카페 메뉴는?',
        hintAnswer: '바닐라라떼'
      })
    });
    expect(shortPwRes.status).toBe(400);
  });

  it('registers, restores device session, logs in, finds ID, and resets password via hint', async () => {
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'MinaRose',
        password: 'pass1234',
        nickname: '미나',
        hintQuestion: '가장 좋아하는 카페 메뉴는?',
        hintAnswer: '딸기 스무디',
        deviceId: 'dev-iphone-1',
        avatarColor: '#FF9EBB',
        accessory: 'ribbon'
      })
    });
    expect(regRes.status).toBe(201);
    const regBody = (await regRes.json()) as {
      profile: { id: string; loginId: string; nickname: string };
      deviceToken: string;
    };
    expect(regBody.profile.loginId).toBe('minarose');
    expect(regBody.profile.nickname).toBe('미나');
    expect(regBody.deviceToken.length).toBeGreaterThan(20);

    const dupCheckRes = await fetch(`${baseUrl}/api/auth/check?loginId=minarose`);
    const dupCheck = (await dupCheckRes.json()) as { available: boolean };
    expect(dupCheck.available).toBe(false);

    const sessionRes = await fetch(`${baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceToken: regBody.deviceToken })
    });
    expect(sessionRes.status).toBe(200);
    const sessionBody = (await sessionRes.json()) as {
      authenticated: boolean;
      profile: { loginId: string };
    };
    expect(sessionBody.authenticated).toBe(true);
    expect(sessionBody.profile.loginId).toBe('minarose');

    const findIdRes = await fetch(`${baseUrl}/api/auth/find-id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nickname: '미나',
        hintQuestion: '가장 좋아하는 카페 메뉴는?',
        hintAnswer: '딸기 스무디'
      })
    });
    expect(findIdRes.status).toBe(200);
    const findIdBody = (await findIdRes.json()) as { loginId: string };
    expect(findIdBody.loginId).toBe('minarose');

    const hintRes = await fetch(`${baseUrl}/api/auth/hint-question`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: 'minarose' })
    });
    expect(hintRes.status).toBe(200);

    const resetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'minarose',
        hintAnswer: '딸기 스무디',
        newPassword: 'new9999'
      })
    });
    expect(resetRes.status).toBe(200);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: 'minarose', password: 'new9999' })
    });
    expect(loginRes.status).toBe(200);

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceToken: regBody.deviceToken })
    });
    expect(logoutRes.status).toBe(200);

    const expiredRes = await fetch(`${baseUrl}/api/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ deviceToken: regBody.deviceToken })
    });
    expect(expiredRes.status).toBe(401);
  });
});
