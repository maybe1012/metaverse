import http from 'node:http';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createArcadeRouter, type ArcadeRepository, type ArcadeScoreRecord } from './arcade.js';

function createMemoryArcadeRepo(): ArcadeRepository {
  const scores: ArcadeScoreRecord[] = [];
  return {
    async createScore(input) {
      const entry: ArcadeScoreRecord = {
        id: `a-${scores.length + 1}`,
        userId: input.userId,
        nickname: input.nickname || '멜로우',
        avatarColor: '#FF9EBB',
        score: input.score,
        maxCombo: input.maxCombo,
        enemiesDefeated: input.enemiesDefeated,
        playedAt: new Date()
      };
      scores.push(entry);
      return entry;
    },
    async getLeaderboard(limit) {
      return [...scores].sort((a, b) => b.score - a.score).slice(0, limit);
    }
  };
}

describe('arcade API routes', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use(createArcadeRouter(createMemoryArcadeRepo()));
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

  it('saves scores and sorts leaderboard descending', async () => {
    await fetch(`${baseUrl}/api/arcade/scores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'u1', nickname: '초코', score: 1200, maxCombo: 6, enemiesDefeated: 14 })
    });
    const highRes = await fetch(`${baseUrl}/api/arcade/scores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'u2', nickname: '딸기', score: 3400, maxCombo: 15, enemiesDefeated: 31 })
    });
    expect(highRes.status).toBe(201);

    const lbRes = await fetch(`${baseUrl}/api/arcade/leaderboard?limit=5`);
    expect(lbRes.status).toBe(200);
    const data = (await lbRes.json()) as { leaderboard: ArcadeScoreRecord[] };
    expect(data.leaderboard).toHaveLength(2);
    expect(data.leaderboard[0]?.nickname).toBe('딸기');
    expect(data.leaderboard[0]?.score).toBe(3400);
  });

  it('rejects negative scores', async () => {
    const res = await fetch(`${baseUrl}/api/arcade/scores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'u1', score: -10 })
    });
    expect(res.status).toBe(400);
  });
});
