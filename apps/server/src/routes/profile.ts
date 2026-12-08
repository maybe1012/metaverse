import { Router } from 'express';
import { ensureUserProfile, prisma, sanitizeId } from '../db.js';

export function createProfileRouter() {
  const router = Router();

  router.get('/api/profile/:id', async (req, res) => {
    try {
      const id = sanitizeId(req.params.id);
      const profile = await prisma.userProfile.findUnique({ where: { id } });
      if (!profile) {
        res.status(404).json({ error: '프로필을 찾을 수 없습니다.' });
        return;
      }
      res.json({ profile });
    } catch (error) {
      console.error('GET /api/profile error:', error);
      res.status(500).json({ error: '프로필 조회에 실패했습니다.' });
    }
  });

  router.post('/api/profile', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        userId?: string;
        nickname?: string;
        avatarColor?: string;
        accessory?: string;
        appearanceJson?: string;
      };
      const profile = await ensureUserProfile(body);
      res.json({ profile });
    } catch (error) {
      console.error('POST /api/profile error:', error);
      res.status(500).json({ error: '프로필 저장에 실패했습니다.' });
    }
  });

  return router;
}
