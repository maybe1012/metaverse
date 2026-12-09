import type { Request, RequestHandler, Response } from 'express';
import { sanitizeId } from '../db.js';
import { hashDeviceToken } from './authService.js';

export interface SessionUserLookup {
  findUserBySessionTokenHash(tokenHash: string): Promise<{ id: string } | null>;
}

/** Reads the device token from `Authorization: Bearer <token>` only (never from the body). */
export function extractBearerToken(req: Pick<Request, 'headers'>): string {
  const header = req.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return '';
}

/**
 * Express guard for personal-data routes. A valid device token is required and the
 * owning user id is stored in `res.locals.authUserId`, so routes never have to trust
 * a `userId` sent by the browser.
 */
export function createSessionGuard(lookup: SessionUserLookup): RequestHandler {
  return async (req, res, next) => {
    try {
      const token = extractBearerToken(req);
      if (!token) {
        res.status(401).json({ error: '로그인이 필요합니다.' });
        return;
      }
      const user = await lookup.findUserBySessionTokenHash(hashDeviceToken(token));
      if (!user) {
        res.status(401).json({ error: '세션이 만료되었거나 유효하지 않습니다. 다시 로그인해 주세요.' });
        return;
      }
      res.locals.authUserId = user.id;
      next();
    } catch (error) {
      console.error('session guard error:', error);
      res.status(500).json({ error: '로그인 상태 확인에 실패했습니다.' });
    }
  };
}

/**
 * The authenticated user id when the session guard ran, otherwise the sanitized id from
 * the request (routers mounted on their own, e.g. in unit tests, have no guard).
 */
export function resolveRequestUserId(res: Response, rawUserId: unknown): string {
  const authUserId: unknown = res.locals.authUserId;
  if (typeof authUserId === 'string' && authUserId.length > 0) {
    return authUserId;
  }
  return sanitizeId(rawUserId);
}
