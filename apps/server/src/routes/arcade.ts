import { Router } from 'express';
import { ensureUserProfile, prisma } from '../db.js';
import { resolveRequestUserId } from '../services/sessionAuth.js';

export interface ArcadeScoreRecord {
  id: string;
  userId: string;
  nickname: string;
  avatarColor: string;
  score: number;
  maxCombo: number;
  enemiesDefeated: number;
  playedAt: Date;
}

export interface ArcadeRepository {
  createScore(input: {
    userId: string;
    nickname?: string;
    score: number;
    maxCombo: number;
    enemiesDefeated: number;
  }): Promise<ArcadeScoreRecord>;
  getLeaderboard(limit: number): Promise<ArcadeScoreRecord[]>;
}

const prismaArcadeRepo: ArcadeRepository = {
  async createScore(input) {
    const profile = await ensureUserProfile({
      userId: input.userId,
      nickname: input.nickname
    });
    const created = await prisma.arcadeScore.create({
      data: {
        userId: input.userId,
        score: input.score,
        maxCombo: input.maxCombo,
        enemiesDefeated: input.enemiesDefeated
      }
    });
    return {
      ...created,
      nickname: profile.nickname,
      avatarColor: profile.avatarColor
    };
  },
  async getLeaderboard(limit) {
    const rows = await prisma.arcadeScore.findMany({
      orderBy: [{ score: 'desc' }, { playedAt: 'asc' }],
      take: limit,
      include: {
        user: {
          select: { nickname: true, avatarColor: true }
        }
      }
    });
    return rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      nickname: row.user.nickname,
      avatarColor: row.user.avatarColor,
      score: row.score,
      maxCombo: row.maxCombo,
      enemiesDefeated: row.enemiesDefeated,
      playedAt: row.playedAt
    }));
  }
};

export function createArcadeRouter(repo: ArcadeRepository = prismaArcadeRepo) {
  const router = Router();

  router.post('/api/arcade/scores', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        userId?: string;
        nickname?: string;
        score?: unknown;
        maxCombo?: unknown;
        enemiesDefeated?: unknown;
      };
      const userId = resolveRequestUserId(res, body.userId);
      const score = Number(body.score);
      if (!Number.isFinite(score) || score < 0 || score > 10_000_000) {
        res.status(400).json({ error: '유효한 점수를 입력해 주세요.' });
        return;
      }

      const maxCombo = Math.max(0, Math.round(Number(body.maxCombo ?? 0) || 0));
      const enemiesDefeated = Math.max(0, Math.round(Number(body.enemiesDefeated ?? 0) || 0));

      const entry = await repo.createScore({
        userId,
        nickname: typeof body.nickname === 'string' ? body.nickname : undefined,
        score: Math.round(score),
        maxCombo,
        enemiesDefeated
      });

      res.status(201).json({ entry });
    } catch (error) {
      console.error('POST /api/arcade/scores error:', error);
      res.status(500).json({ error: '아케이드 점수 저장에 실패했습니다.' });
    }
  });

  router.get('/api/arcade/leaderboard', async (req, res) => {
    try {
      const rawLimit = Number(req.query.limit ?? 10);
      const limit = Number.isFinite(rawLimit)
        ? Math.max(1, Math.min(50, Math.round(rawLimit)))
        : 10;
      const leaderboard = await repo.getLeaderboard(limit);
      res.json({ leaderboard });
    } catch (error) {
      console.error('GET /api/arcade/leaderboard error:', error);
      res.status(500).json({ error: '랭킹 조회에 실패했습니다.' });
    }
  });

  return router;
}
