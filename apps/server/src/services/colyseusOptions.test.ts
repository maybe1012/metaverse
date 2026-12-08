import { describe, expect, it } from 'vitest';
import { buildColyseusScaling } from './colyseusOptions.js';

describe('buildColyseusScaling', () => {
  it('disables Redis driver and presence when REDIS_URL is empty', () => {
    const cfg = buildColyseusScaling('');
    expect(cfg.redisEnabled).toBe(false);
    expect(cfg.driver).toBeUndefined();
    expect(cfg.presence).toBeUndefined();
  });

  it('creates RedisDriver and RedisPresence when REDIS_URL is provided', async () => {
    const cfg = buildColyseusScaling('redis://localhost:6380');
    expect(cfg.redisEnabled).toBe(true);
    expect(cfg.driver).toBeDefined();
    expect(cfg.presence).toBeDefined();
    await cfg.driver?.shutdown();
    cfg.presence?.shutdown();
  });
});
