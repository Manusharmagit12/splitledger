import Redis from 'ioredis';
import { env } from './env.js';

let redisClient = null;
let redisAvailable = false;

export function initRedis() {
  if (!env.redisUrl) {
    console.log('[Cache] REDIS_URL not set; using in-memory fallback cache');
    return null;
  }

  try {
    redisClient = new Redis(env.redisUrl, {
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 3) {
          return null; // Stop retrying and fall back cleanly
        }
        return Math.min(times * 200, 1000);
      },
    });

    redisClient.on('ready', () => {
      redisAvailable = true;
      console.log('[Cache] Redis connected and ready');
    });

    redisClient.on('error', (err) => {
      if (redisAvailable) {
        console.warn('[Cache] Redis error, falling back to memory:', err.message);
      }
      redisAvailable = false;
    });

    redisClient.on('end', () => {
      redisAvailable = false;
    });

    redisClient.connect().catch(() => {
      redisAvailable = false;
    });

    return redisClient;
  } catch (err) {
    console.warn('[Cache] Failed to initialize Redis:', err.message);
    return null;
  }
}

export function getRedisState() {
  return {
    configured: Boolean(env.redisUrl),
    connected: redisAvailable,
    client: redisClient,
  };
}

export async function closeRedis() {
  if (redisClient) {
    try {
      await redisClient.quit();
    } catch {
      redisClient.disconnect();
    }
    redisClient = null;
    redisAvailable = false;
  }
}
