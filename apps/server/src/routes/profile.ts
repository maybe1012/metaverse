import { Router } from 'express';
import { ensureUserProfile, prisma, sanitizeId } from '../db.js';
import { resolveRequestUserId } from '../services/sessionAuth.js';

interface PublicProfileSource {
  id: string;
  nickname: string;
  bio: string;
  avatarColor: string;
  accessory: string;
  appearanceJson: string;
}

/**
 * Only display fields leave the server. The stored row also holds loginId, passwordHash,
 * hintQuestion and hintAnswerHash, which must never be sent to a browser.
 */
export function toPublicProfile(profile: PublicProfileSource) {
  return {
    id: profile.id,
    nickname: profile.nickname,
    bio: profile.bio,
    avatarColor: profile.avatarColor,
    accessory: profile.accessory,
    appearanceJson: profile.appearanceJson
  };
}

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
      res.json({ profile: toPublicProfile(profile) });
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
        bio?: string;
        avatarColor?: string;
        accessory?: string;
        appearanceJson?: string;
      };
      const profile = await ensureUserProfile({
        ...body,
        userId: resolveRequestUserId(res, body.userId)
      });
      res.json({ profile: toPublicProfile(profile) });
    } catch (error) {
      console.error('POST /api/profile error:', error);
      res.status(500).json({ error: '프로필 저장에 실패했습니다.' });
    }
  });

  return router;
}
