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

    const pingRes = await fetch(`${baseUrl}/ping.css`);
    expect(pingRes.status).toBe(200);
    expect(pingRes.headers.get('content-type')).toContain('text/css');
  });

  it('serves built web static files when webDistDir is provided without blocking /api', async () => {
    const { mkdtempSync, rmSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const dir = mkdtempSync(join(tmpdir(), 'mellowtown-web-'));
    writeFileSync(join(dir, 'index.html'), '<html><body>MellowTown Live</body></html>');

    const staticApp = createExpressApp({
      webDistDir: dir,
      checkHealth: async () => ({ db: true, redis: false })
    });
    const staticServer = http.createServer(staticApp);
    await new Promise<void>((resolve) => {
      staticServer.listen(0, '127.0.0.1', () => resolve());
    });
    try {
      const addr = staticServer.address() as { port: number };
      const htmlRes = await fetch(`http://127.0.0.1:${addr.port}/`);
      expect(htmlRes.status).toBe(200);
      expect(await htmlRes.text()).toContain('MellowTown Live');

      const apiRes = await fetch(`http://127.0.0.1:${addr.port}/api/unknown`);
      expect(apiRes.status).toBe(404);
    } finally {
      await new Promise<void>((resolve) => staticServer.close(() => resolve()));
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
