import { RedisDriver } from '@colyseus/redis-driver';
import { RedisPresence } from '@colyseus/redis-presence';

export interface ColyseusScalingConfig {
  redisEnabled: boolean;
  redisUrl: string;
  driver?: RedisDriver;
  presence?: RedisPresence;
}

export function buildColyseusScaling(redisUrl = process.env.REDIS_URL ?? ''): ColyseusScalingConfig {
  const trimmed = redisUrl.trim();
  if (!trimmed) {
    return {
      redisEnabled: false,
      redisUrl: ''
    };
  }

  return {
    redisEnabled: true,
    redisUrl: trimmed,
    driver: new RedisDriver(trimmed),
    presence: new RedisPresence(trimmed)
  };
}
