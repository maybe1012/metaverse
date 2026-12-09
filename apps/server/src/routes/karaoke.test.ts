import http from 'node:http';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createKaraokeRouter, type KaraokeRepository } from './karaoke.js';
import type { KaraokeSongLogRecord } from '../services/karaokeUtils.js';

function createMemoryKaraokeRepo(): KaraokeRepository {
  const logs: KaraokeSongLogRecord[] = [];
  return {
    async logSong(input) {
      const existing = logs.find(
        (l) => l.userId === input.userId && l.title === input.title && l.artist === input.artist
      );
      if (existing) {
        existing.singCount += 1;
        existing.keyOffset = input.keyOffset;
        existing.memo = input.memo || existing.memo;
        existing.lastSungAt = new Date();
        return existing;
      }
      const created: KaraokeSongLogRecord = {
        id: `k-${logs.length + 1}`,
        userId: input.userId,
        title: input.title,
        artist: input.artist,
        youtubeUrl: input.youtubeUrl,
        keyOffset: input.keyOffset,
        memo: input.memo,
        singCount: 1,
        lastSungAt: new Date()
      };
      logs.push(created);
      return created;
    },
    async listFavorites(userId, limit) {
      return logs.filter((l) => l.userId === userId).slice(0, limit);
    }
  };
}

describe('karaoke API routes', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    const app = express();
    app.use(express.json());
    app.use(
      createKaraokeRouter(createMemoryKaraokeRepo(), async (query) => ({
        available: true,
        videos: query
          ? [{ videoId: 'yckntxi09C8', title: `${query} MR`, channel: 'TJ', thumbnail: '' }]
          : []
      }))
    );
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

  it('returns search results for the reserve list', async () => {
    const res = await fetch(`${baseUrl}/api/karaoke/search?q=${encodeURIComponent('밤양갱')}`);
    expect(res.status).toBe(200);
    const data = (await res.json()) as { available: boolean; videos: { videoId: string; title: string }[] };
    expect(data.available).toBe(true);
    expect(data.videos[0]).toMatchObject({ videoId: 'yckntxi09C8', title: '밤양갱 MR' });
  });

  it('accumulates singCount on repeated songs and returns sorted favorites', async () => {
    await fetch(`${baseUrl}/api/karaoke/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'u1',
        title: '밤양갱',
        artist: '비비',
        youtubeUrl: 'https://youtu.be/dQw4w9WgXcQ',
        keyOffset: 1,
        memo: '달디단'
      })
    });
    await fetch(`${baseUrl}/api/karaoke/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'u1',
        title: '밤양갱',
        artist: '비비',
        keyOffset: 2
      })
    });
    await fetch(`${baseUrl}/api/karaoke/logs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: 'u1',
        title: '좋은 날',
        artist: '아이유'
      })
    });

    const res = await fetch(`${baseUrl}/api/karaoke/favorites?userId=u1`);
    expect(res.status).toBe(200);
    const data = (await res.json()) as { favorites: KaraokeSongLogRecord[] };
    expect(data.favorites).toHaveLength(2);
    expect(data.favorites[0]?.title).toBe('밤양갱');
    expect(data.favorites[0]?.singCount).toBe(2);
    expect(data.favorites[0]?.keyOffset).toBe(2);
  });
});
