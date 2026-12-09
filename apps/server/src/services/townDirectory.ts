import { prisma } from '../db.js';
import { prismaAuthRepo } from '../routes/auth.js';
import { hashDeviceToken } from './authService.js';

export interface WhisperRecord {
  fromUserId: string;
  toUserId: string;
  text: string;
  createdAt: number;
}

/**
 * What the realtime room needs from the database: who a connection belongs to, and the
 * stored 1:1 whispers between two accounts. Kept behind an interface so the room can be
 * unit-tested (and can run) without a database.
 */
export interface TownDirectory {
  resolveUserId(deviceToken: string): Promise<string | null>;
  saveWhisper(fromUserId: string, toUserId: string, text: string): Promise<void>;
  /** Oldest first, at most `limit` of the most recent messages between the two users. */
  listWhispers(userA: string, userB: string, limit: number): Promise<WhisperRecord[]>;
}

export function createPrismaTownDirectory(): TownDirectory {
  return {
    async resolveUserId(deviceToken) {
      const user = await prismaAuthRepo.findUserBySessionTokenHash(hashDeviceToken(deviceToken));
      return user?.id ?? null;
    },
    async saveWhisper(fromUserId, toUserId, text) {
      await prisma.directMessage.create({ data: { fromUserId, toUserId, text } });
    },
    async listWhispers(userA, userB, limit) {
      const rows = await prisma.directMessage.findMany({
        where: {
          OR: [
            { fromUserId: userA, toUserId: userB },
            { fromUserId: userB, toUserId: userA }
          ]
        },
        orderBy: { createdAt: 'desc' },
        take: limit
      });
      return rows
        .reverse()
        .map((row) => ({
          fromUserId: row.fromUserId,
          toUserId: row.toUserId,
          text: row.text,
          createdAt: row.createdAt.getTime()
        }));
    }
  };
}
