import './env.js';
import http from 'node:http';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { createExpressApp } from './app.js';
import { prisma } from './db.js';
import { TownRoom } from './rooms/TownRoom.js';
import { buildColyseusScaling } from './services/colyseusOptions.js';
import { createPrismaTownDirectory } from './services/townDirectory.js';

const PORT = Number(process.env.PORT ?? 3001);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN ?? 'http://localhost:5173';
const scaling = buildColyseusScaling();

const app = createExpressApp({
  clientOrigin: CLIENT_ORIGIN,
  checkHealth: async () => {
    let dbOk = false;
    let redisOk = false;
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbOk = true;
    } catch {
      dbOk = false;
    }
    if (scaling.presence) {
      try {
        await Promise.race([
          scaling.presence.setex('mellowtown:health', 'ok', 15),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 1500))
        ]);
        redisOk = true;
      } catch {
        redisOk = false;
      }
    }
    return { db: dbOk, redis: redisOk };
  }
});

const httpServer = http.createServer(app);

const gameServer = new Server({
  transport: new WebSocketTransport({
    server: httpServer
  }),
  ...(scaling.driver ? { driver: scaling.driver } : {}),
  ...(scaling.presence ? { presence: scaling.presence } : {})
});

TownRoom.directory = createPrismaTownDirectory();
gameServer.define('town', TownRoom).filterBy(['roomCode']);

httpServer.listen(PORT, () => {
  console.log(
    `MellowTown server listening on http://localhost:${PORT} (Redis scaling: ${scaling.redisEnabled ? 'ON' : 'OFF'})`
  );
});
