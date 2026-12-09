import { Router } from 'express';
import { ensureUserProfile, prisma } from '../db.js';
import { resolveRequestUserId } from '../services/sessionAuth.js';
import { computeStudyStats, type StudySessionRecord } from '../services/studyStats.js';

export interface StudyRepository {
  createSession(input: {
    userId: string;
    nickname?: string;
    subject: string;
    memo: string;
    durationSeconds: number;
    focusScore: number;
    startedAt: Date;
    endedAt: Date;
  }): Promise<StudySessionRecord>;
  listSessions(userId: string, limit: number): Promise<StudySessionRecord[]>;
}

const prismaStudyRepo: StudyRepository = {
  async createSession(input) {
    await ensureUserProfile({ userId: input.userId, nickname: input.nickname });
    return prisma.studySession.create({
      data: {
        userId: input.userId,
        subject: input.subject,
        memo: input.memo,
        durationSeconds: input.durationSeconds,
        focusScore: input.focusScore,
        startedAt: input.startedAt,
        endedAt: input.endedAt
      }
    });
  },
  async listSessions(userId, limit) {
    return prisma.studySession.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      take: limit
    });
  }
};

// Statistics must cover the whole history; 500 rows silently truncated the totals.
const STATS_SESSION_LIMIT = 20_000;

export function createStudyRouter(repo: StudyRepository = prismaStudyRepo) {
  const router = Router();

  router.post('/api/study', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        userId?: string;
        nickname?: string;
        subject?: unknown;
        memo?: unknown;
        durationSeconds?: unknown;
        focusScore?: unknown;
        startedAt?: unknown;
      };

      const userId = resolveRequestUserId(res, body.userId);
      const subject =
        typeof body.subject === 'string' ? body.subject.trim().slice(0, 40) : '';
      const durationSeconds = Number(body.durationSeconds);

      if (!subject) {
        res.status(400).json({ error: '과목(subject)을 입력해 주세요.' });
        return;
      }
      if (!Number.isFinite(durationSeconds) || durationSeconds < 1 || durationSeconds > 86400) {
        res.status(400).json({ error: '공부 시간은 1초 이상 24시간 이하로 입력해 주세요.' });
        return;
      }

      const rawFocus = Number(body.focusScore ?? 5);
      const focusScore = Number.isFinite(rawFocus)
        ? Math.max(1, Math.min(5, Math.round(rawFocus)))
        : 5;
      const memo = typeof body.memo === 'string' ? body.memo.trim().slice(0, 500) : '';

      const endedAt = new Date();
      const fallbackStart = new Date(endedAt.getTime() - Math.round(durationSeconds) * 1000);
      const clientStart =
        typeof body.startedAt === 'string' && !Number.isNaN(Date.parse(body.startedAt))
          ? new Date(body.startedAt)
          : null;
      // A start time in the future (wrong device clock) would break the daily statistics
      const parsedStart =
        clientStart && clientStart.getTime() <= endedAt.getTime() ? clientStart : fallbackStart;

      const session = await repo.createSession({
        userId,
        nickname: typeof body.nickname === 'string' ? body.nickname : undefined,
        subject,
        memo,
        durationSeconds: Math.round(durationSeconds),
        focusScore,
        startedAt: parsedStart,
        endedAt
      });

      res.status(201).json({ session });
    } catch (error) {
      console.error('POST /api/study error:', error);
      res.status(500).json({ error: '공부 기록 저장에 실패했습니다.' });
    }
  });

  router.get('/api/study', async (req, res) => {
    try {
      const userId = resolveRequestUserId(res, req.query.userId);
      const rawLimit = Number(req.query.limit ?? 30);
      const limit = Number.isFinite(rawLimit)
        ? Math.max(1, Math.min(100, Math.round(rawLimit)))
        : 30;
      const sessions = await repo.listSessions(userId, limit);
      res.json({ sessions });
    } catch (error) {
      console.error('GET /api/study error:', error);
      res.status(500).json({ error: '공부 기록 조회에 실패했습니다.' });
    }
  });

  router.get('/api/study/stats', async (req, res) => {
    try {
      const userId = resolveRequestUserId(res, req.query.userId);
      const sessions = await repo.listSessions(userId, STATS_SESSION_LIMIT);
      res.json(computeStudyStats(sessions));
    } catch (error) {
      console.error('GET /api/study/stats error:', error);
      res.status(500).json({ error: '공부 통계 계산에 실패했습니다.' });
    }
  });

  return router;
}
