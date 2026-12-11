import { getRedisState } from '../config/redis.js';

const memoryCache = new Map();
const DEFAULT_TTL_SECONDS = 120;

function cleanupExpiredMemoryKey(key) {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.value;
}

export const cacheService = {
  async get(key) {
    const { connected, client } = getRedisState();
    if (connected && client) {
      try {
        const raw = await client.get(key);
        return raw ? JSON.parse(raw) : null;
      } catch {
        // Fallback silently to memory cache
      }
    }
    return cleanupExpiredMemoryKey(key);
  },

  async set(key, value, ttlSeconds = DEFAULT_TTL_SECONDS) {
    const { connected, client } = getRedisState();
    if (connected && client) {
      try {
        await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
        return true;
      } catch {
        // Fallback silently
      }
    }
    memoryCache.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
    return true;
  },

  async del(key) {
    const { connected, client } = getRedisState();
    if (connected && client) {
      try {
        await client.del(key);
      } catch {
        // Ignore
      }
    }
    memoryCache.delete(key);
  },

  async delPattern(pattern) {
    const { connected, client } = getRedisState();
    const regex = new RegExp(`^${pattern.replace(/\*/g, '.*')}$`);

    if (connected && client) {
      try {
        let cursor = '0';
        do {
          const [nextCursor, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
          cursor = nextCursor;
          if (keys.length > 0) {
            await client.del(...keys);
          }
        } while (cursor !== '0');
      } catch {
        // Ignore
      }
    }

    for (const key of memoryCache.keys()) {
      if (regex.test(key)) {
        memoryCache.delete(key);
      }
    }
  },

  async invalidateGroup(groupId, memberUserIds = []) {
    const ops = [
      this.delPattern(`group:${groupId}:*`),
      this.delPattern(`dashboard:user:*`),
    ];
    for (const uid of memberUserIds) {
      ops.push(this.delPattern(`dashboard:user:${uid}*`));
    }
    await Promise.all(ops);
  },

  clearMemory() {
    memoryCache.clear();
  },
};
