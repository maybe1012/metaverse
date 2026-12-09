import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  buildScpArgs,
  parseDotEnv,
  pushCafe24File,
  readCafe24Config
} from './cafe24-relay.mjs';

test('parseDotEnv parses values, strips quotes, and skips comments', () => {
  const parsed = parseDotEnv(`
# comment line
PORT=3001
DATABASE_URL="postgresql://user:pass@localhost:5432/db?schema=public"
CAFE24_SSH_KEY='tools/cafe24_key'

EMPTY=
  `);
  assert.equal(parsed.PORT, '3001');
  assert.equal(parsed.DATABASE_URL, 'postgresql://user:pass@localhost:5432/db?schema=public');
  assert.equal(parsed.CAFE24_SSH_KEY, 'tools/cafe24_key');
  assert.equal(parsed.EMPTY, '');
});

test('readCafe24Config disables relay when required variables are omitted', () => {
  const cfg = readCafe24Config({ CAFE24_SSH_HOST: 'limitp.cafe24.com' }, 'D:\\metaverse');
  assert.equal(cfg.enabled, false);
});

test('readCafe24Config resolves key path and builds exact scp args', () => {
  const rootDir = path.resolve('D:/metaverse');
  const cfg = readCafe24Config(
    {
      CAFE24_SSH_HOST: 'limitp.cafe24.com',
      CAFE24_SSH_PORT: '3822',
      CAFE24_SSH_USER: 'limitp',
      CAFE24_SSH_PATH: 'www/metaverse/',
      CAFE24_SSH_KEY: 'tools/cafe24_key',
      CAFE24_PUBLIC_URL: 'https://limitp.cafe24.com/metaverse/'
    },
    rootDir
  );

  assert.equal(cfg.enabled, true);
  assert.equal(cfg.port, 3822);
  assert.equal(cfg.remotePath, 'www/metaverse');
  assert.equal(cfg.publicUrl, 'https://limitp.cafe24.com/metaverse');
  assert.equal(cfg.keyPath, path.resolve(rootDir, 'tools/cafe24_key'));

  const args = buildScpArgs(cfg, path.resolve(rootDir, 'deploy/cafe24/url.txt'), 'url.txt');
  assert.deepEqual(args, [
    '-q',
    '-i',
    path.resolve(rootDir, 'tools/cafe24_key'),
    '-P',
    '3822',
    '-o',
    'BatchMode=yes',
    '-o',
    'StrictHostKeyChecking=accept-new',
    '-o',
    'ConnectTimeout=15',
    path.resolve(rootDir, 'deploy/cafe24/url.txt'),
    'limitp@limitp.cafe24.com:www/metaverse/url.txt'
  ]);
});

test('pushCafe24File retries transient scp errors and succeeds', async () => {
  let calls = 0;
  const result = await pushCafe24File({
    config: {
      enabled: true,
      host: 'limitp.cafe24.com',
      port: 3822,
      user: 'limitp',
      remotePath: 'www/metaverse',
      keyPath: 'tools/cafe24_key',
      publicUrl: ''
    },
    retries: 3,
    baseDelayMs: 1,
    sleep: async () => {},
    logger: { warn: () => {} },
    uploader: async () => {
      calls += 1;
      if (calls < 2) {
        throw new Error('temporary network error');
      }
    }
  });

  assert.equal(result.ok, true);
  assert.equal(result.attempts, 2);
});

test('pushCafe24File skips cleanly when config is disabled', async () => {
  const result = await pushCafe24File({
    config: { enabled: false, reason: 'missing config' }
  });
  assert.equal(result.ok, false);
  assert.equal(result.skipped, true);
  assert.equal(result.attempts, 0);
});
