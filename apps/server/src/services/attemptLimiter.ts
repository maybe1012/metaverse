export interface AttemptLimiterOptions {
  /** Failures allowed inside one window before the key is blocked. */
  maxFailures: number;
  windowMs: number;
  /** Upper bound of tracked keys so a flood of distinct keys cannot grow memory forever. */
  maxKeys?: number;
  now?: () => number;
}

interface AttemptEntry {
  count: number;
  resetAt: number;
}

export interface AttemptLimiter {
  /** Seconds left until the key is usable again, or 0 when it is not blocked. */
  retryAfterSeconds(key: string): number;
  recordFailure(key: string): void;
  reset(key: string): void;
}

/**
 * In-memory failed-attempt counter used to slow down password / hint-answer guessing.
 * A single Node process serves MellowTown, so process memory is enough here.
 */
export function createAttemptLimiter(options: AttemptLimiterOptions): AttemptLimiter {
  const { maxFailures, windowMs } = options;
  const maxKeys = options.maxKeys ?? 10_000;
  const now = options.now ?? Date.now;
  const entries = new Map<string, AttemptEntry>();

  const prune = () => {
    const current = now();
    for (const [key, entry] of entries) {
      if (entry.resetAt <= current) entries.delete(key);
    }
    // Still full of live entries: drop the oldest ones (Map keeps insertion order)
    while (entries.size >= maxKeys) {
      const oldest = entries.keys().next().value;
      if (oldest === undefined) break;
      entries.delete(oldest);
    }
  };

  const liveEntry = (key: string): AttemptEntry | undefined => {
    const entry = entries.get(key);
    if (!entry) return undefined;
    if (entry.resetAt <= now()) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  };

  return {
    retryAfterSeconds(key) {
      const entry = liveEntry(key);
      if (!entry || entry.count < maxFailures) return 0;
      return Math.max(1, Math.ceil((entry.resetAt - now()) / 1000));
    },
    recordFailure(key) {
      const entry = liveEntry(key);
      if (entry) {
        entry.count += 1;
        return;
      }
      if (entries.size >= maxKeys) prune();
      entries.set(key, { count: 1, resetAt: now() + windowMs });
    },
    reset(key) {
      entries.delete(key);
    }
  };
}
