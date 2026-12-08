import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createExpressApp } from './app.js';

describe('GET /health', () => {
  let server: http.Server;
  let baseUrl = '';

  beforeAll(async () => {
    const app = createExpressApp({
      checkHealth: async () => ({ db: true, redis: true })
    });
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

  it('reports database and redis health status', async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; db: boolean; redis: boolean };
    expect(body.ok).toBe(true);
    expect(body.db).toBe(true);
    expect(body.redis).toBe(true);
  });
});
