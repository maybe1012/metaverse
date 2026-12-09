import { describe, expect, it } from 'vitest';
import { createAttemptLimiter } from './attemptLimiter.js';

describe('createAttemptLimiter', () => {
  it('blocks a key after the allowed failures and frees it when the window ends', () => {
    let now = 1_000_000;
    const limiter = createAttemptLimiter({ maxFailures: 3, windowMs: 60_000, now: () => now });

    limiter.recordFailure('login:mina');
    limiter.recordFailure('login:mina');
    expect(limiter.retryAfterSeconds('login:mina')).toBe(0);

    limiter.recordFailure('login:mina');
    expect(limiter.retryAfterSeconds('login:mina')).toBe(60);
    expect(limiter.retryAfterSeconds('login:other')).toBe(0);

    now += 59_000;
    expect(limiter.retryAfterSeconds('login:mina')).toBe(1);

    now += 1_000;
    expect(limiter.retryAfterSeconds('login:mina')).toBe(0);
  });

  it('clears the counter on reset and never tracks more than maxKeys', () => {
    const limiter = createAttemptLimiter({ maxFailures: 1, windowMs: 60_000, maxKeys: 2 });
    limiter.recordFailure('a');
    expect(limiter.retryAfterSeconds('a')).toBeGreaterThan(0);
    limiter.reset('a');
    expect(limiter.retryAfterSeconds('a')).toBe(0);

    limiter.recordFailure('a');
    limiter.recordFailure('b');
    limiter.recordFailure('c');
    // 'a' was the oldest entry and had to make room for 'c'
    expect(limiter.retryAfterSeconds('a')).toBe(0);
    expect(limiter.retryAfterSeconds('c')).toBeGreaterThan(0);
  });
});
