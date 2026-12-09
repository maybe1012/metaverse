import { Router } from 'express';
import { ensureUserProfile, prisma } from '../db.js';
import { resolveRequestUserId } from '../services/sessionAuth.js';
import {
  extractYoutubeVideoId,
  sortFavoriteSongs,
  type KaraokeSongLogRecord
} from '../services/karaokeUtils.js';
import { searchKaraokeVideos, type KaraokeSearchResult } from '../services/karaokeSearch.js';

export type KaraokeSearcher = (query: string) => Promise<KaraokeSearchResult>;

export interface KaraokeRepository {
  logSong(input: {
    userId: string;
    nickname?: string;
    title: string;
    artist: string;
    youtubeUrl: string;
    keyOffset: number;
    memo: string;
  }): Promise<KaraokeSongLogRecord>;
  listFavorites(userId: string, limit: number): Promise<KaraokeSongLogRecord[]>;
}

const prismaKaraokeRepo: KaraokeRepository = {
  async logSong(input) {
    await ensureUserProfile({ userId: input.userId, nickname: input.nickname });
    return prisma.karaokeSongLog.upsert({
      where: {
        userId_title_artist: {
          userId: input.userId,
          title: input.title,
          artist: input.artist
        }
      },
      create: {
        userId: input.userId,
        title: input.title,
        artist: input.artist,
        youtubeUrl: input.youtubeUrl,
        keyOffset: input.keyOffset,
        memo: input.memo,
        singCount: 1,
        lastSungAt: new Date()
      },
      update: {
        youtubeUrl: input.youtubeUrl || undefined,
        keyOffset: input.keyOffset,
        memo: input.memo || undefined,
        singCount: { increment: 1 },
        lastSungAt: new Date()
      }
    });
  },
  async listFavorites(userId, limit) {
    return prisma.karaokeSongLog.findMany({
      where: { userId },
      orderBy: [{ singCount: 'desc' }, { lastSungAt: 'desc' }],
      take: limit
    });
  }
};

export function createKaraokeRouter(
  repo: KaraokeRepository = prismaKaraokeRepo,
  search: KaraokeSearcher = (query) => searchKaraokeVideos(query)
) {
  const router = Router();

  router.get('/api/karaoke/search', async (req, res) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      res.json(await search(q));
    } catch (error) {
      console.error('GET /api/karaoke/search error:', error);
      res.status(500).json({ error: '노래 검색에 실패했습니다.' });
    }
  });

  router.post('/api/karaoke/logs', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        userId?: string;
        nickname?: string;
        title?: unknown;
        artist?: unknown;
        youtubeUrl?: unknown;
        keyOffset?: unknown;
        memo?: unknown;
      };

      const userId = resolveRequestUserId(res, body.userId);
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 80) : '';
      const artist = typeof body.artist === 'string' ? body.artist.trim().slice(0, 60) : '미상';
      if (!title) {
        res.status(400).json({ error: '곡 제목을 입력해 주세요.' });
        return;
      }

      const rawUrl = typeof body.youtubeUrl === 'string' ? body.youtubeUrl.trim() : '';
      const videoId = extractYoutubeVideoId(rawUrl);
      const safeYoutubeUrl = videoId ? `https://www.youtube.com/watch?v=${videoId}` : '';

      const rawKey = Number(body.keyOffset ?? 0);
      const keyOffset = Number.isFinite(rawKey)
        ? Math.max(-4, Math.min(4, Math.round(rawKey)))
        : 0;
      const memo = typeof body.memo === 'string' ? body.memo.trim().slice(0, 300) : '';

      const log = await repo.logSong({
        userId,
        nickname: typeof body.nickname === 'string' ? body.nickname : undefined,
        title,
        artist: artist || '미상',
        youtubeUrl: safeYoutubeUrl,
        keyOffset,
        memo
      });

      res.status(201).json({ log });
    } catch (error) {
      console.error('POST /api/karaoke/logs error:', error);
      res.status(500).json({ error: '애창곡 기록 저장에 실패했습니다.' });
    }
  });

  router.get('/api/karaoke/favorites', async (req, res) => {
    try {
      const userId = resolveRequestUserId(res, req.query.userId);
      const rawLimit = Number(req.query.limit ?? 10);
      const limit = Number.isFinite(rawLimit)
        ? Math.max(1, Math.min(30, Math.round(rawLimit)))
        : 10;
      const favorites = sortFavoriteSongs(await repo.listFavorites(userId, limit));
      res.json({ favorites });
    } catch (error) {
      console.error('GET /api/karaoke/favorites error:', error);
      res.status(500).json({ error: '애창곡 TOP 조회에 실패했습니다.' });
    }
  });

  return router;
}
