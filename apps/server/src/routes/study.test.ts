import http from 'node:http';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createStudyRouter, type StudyRepository } from './study.js';
import type { StudySessionRecord } from '../services/studyStats.js';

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

describe('study API routes', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use(createStudyRouter(createMemoryStudyRepo()));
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

  it('validates study session payload and rejects invalid duration', async () => {
    const badRes = await fetch(`${baseUrl}/api/study`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'u1', subject: '개발', durationSeconds: 0 })
    });
    expect(badRes.status).toBe(400);
  });

  it('creates study sessions, lists them, and returns stats', async () => {
    const createRes = await fetch(`${baseUrl}/api/study`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'u1',
        subject: '개발',
        memo: 'React Three Fiber 학습',
        durationSeconds: 1500,
        focusScore: 5
      })
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { session: { id: string; subject: string } };
    expect(created.session.subject).toBe('개발');

    const listRes = await fetch(`${baseUrl}/api/study?userId=u1`);
    expect(listRes.status).toBe(200);
    const listData = (await listRes.json()) as { sessions: unknown[] };
    expect(listData.sessions).toHaveLength(1);

    const statsRes = await fetch(`${baseUrl}/api/study/stats?userId=u1`);
    expect(statsRes.status).toBe(200);
    const stats = (await statsRes.json()) as { todaySeconds: number; sessionCount: number };
    expect(stats.todaySeconds).toBe(1500);
    expect(stats.sessionCount).toBe(1);
  });
});
