import Redis from 'ioredis';
import { PrismaClient, FeedFormat, EpisodeStatus } from '@podcast/shared';
import { generateETag } from '@podcast/shared';
import { logger } from './logger';
import { generateFeed, FeedGenerationOptions, FeedResult } from './generator';
import { FEED_CACHE_TTL, CACHE_KEY_PREFIX, LOCK_KEY_PREFIX, FEED_ETAG_ENABLED } from './config';

const prisma = new PrismaClient();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

export interface CachedFeed {
  content: string;
  contentType: string;
  etag: string;
  lastModified: string;
  createdAt: number;
  expiresAt: number;
}

function getCacheKey(showId: string, format: FeedFormat): string {
  return `${CACHE_KEY_PREFIX}${showId}:${format}`;
}

function getLockKey(showId: string, format: FeedFormat): string {
  return `${LOCK_KEY_PREFIX}${showId}:${format}`;
}

export async function getCachedFeed(showId: string, format: FeedFormat): Promise<CachedFeed | null> {
  const key = getCacheKey(showId, format);
  const data = await redis.get(key);
  if (!data) return null;

  try {
    return JSON.parse(data);
  } catch (err) {
    logger.error(`Failed to parse cached feed: ${err}`);
    await redis.del(key);
    return null;
  }
}

export async function setCachedFeed(
  showId: string,
  format: FeedFormat,
  feed: FeedResult,
  ttl: number = FEED_CACHE_TTL
): Promise<void> {
  const key = getCacheKey(showId, format);
  const cached: CachedFeed = {
    ...feed,
    createdAt: Date.now(),
    expiresAt: Date.now() + ttl * 1000
  };
  await redis.set(key, JSON.stringify(cached), 'EX', ttl);

  await prisma.feedCache.upsert({
    where: { showId_format: { showId, format } },
    create: {
      showId,
      format,
      etag: feed.etag,
      content: feed.content,
      expiresAt: new Date(cached.expiresAt)
    },
    update: {
      etag: feed.etag,
      content: feed.content,
      expiresAt: new Date(cached.expiresAt),
      updatedAt: new Date()
    }
  });
}

export async function invalidateFeedCache(showId: string): Promise<void> {
  const formats = Object.values(FeedFormat);
  const keys = formats.map(f => getCacheKey(showId, f));

  logger.info(`Invalidating feed cache for show ${showId}: ${formats.join(', ')}`);

  await redis.del(...keys);

  await prisma.feedCache.deleteMany({
    where: { showId }
  });

  redis.publish('feed:invalidated', JSON.stringify({
    showId,
    formats,
    timestamp: new Date().toISOString()
  }));
}

export async function invalidateAllFeeds(): Promise<void> {
  logger.info('Invalidating all feed caches');
  const keys = await redis.keys(`${CACHE_KEY_PREFIX}*`);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
  await prisma.feedCache.deleteMany({});
  redis.publish('feed:all-invalidated', JSON.stringify({
    timestamp: new Date().toISOString()
  }));
}

export async function checkETag(showId: string, format: FeedFormat, ifNoneMatch: string | undefined): Promise<boolean> {
  if (!FEED_ETAG_ENABLED || !ifNoneMatch) return false;

  const cached = await getCachedFeed(showId, format);
  if (!cached) return false;

  const etags = ifNoneMatch.split(',').map(e => e.trim());
  return etags.includes(cached.etag) || etags.includes('*');
}

export async function getFeed(
  showId: string,
  format: FeedFormat,
  options: Omit<FeedGenerationOptions, 'format'> = {}
): Promise<FeedResult & { fromCache: boolean }> {
  const cached = await getCachedFeed(showId, format);

  if (cached && cached.expiresAt > Date.now()) {
    logger.debug(`Cache hit for feed: ${showId}/${format}`);
    return {
      content: cached.content,
      contentType: cached.contentType,
      etag: cached.etag,
      lastModified: cached.lastModified,
      fromCache: true
    };
  }

  const lockKey = getLockKey(showId, format);
  const lock = await redis.set(lockKey, '1', 'NX', 'EX', 30);
  if (!lock) {
    logger.debug(`Another process generating feed, waiting...`);
    await new Promise(resolve => setTimeout(resolve, 1000));
    return getFeed(showId, format, options);
  }

  try {
    logger.debug(`Cache miss, generating feed: ${showId}/${format}`);

    const show = await prisma.show.findUnique({
      where: { id: showId },
      include: {
        episodes: {
          include: {
            media: true,
            chapters: { orderBy: { startTime: 'asc' } },
            sponsorPlacements: { include: { sponsor: true } }
          },
          orderBy: { publishAt: 'desc' }
        }
      }
    });

    if (!show) {
      throw new Error('Show not found');
    }

    const result = await generateFeed(show as any, { ...options, format });

    await setCachedFeed(showId, format, result);

    return { ...result, fromCache: false };

  } finally {
    await redis.del(lockKey);
  }
}

export async function regenerateFeed(showId: string, format: FeedFormat): Promise<FeedResult> {
  logger.info(`Regenerating feed: ${showId}/${format}`);
  await invalidateFeedCache(showId);
  const result = await getFeed(showId, format);
  return result;
}

export async function warmupFeed(showId: string): Promise<void> {
  logger.info(`Warming up feed cache for show ${showId}`);
  const formats = Object.values(FeedFormat);
  for (const format of formats) {
    try {
      await getFeed(showId, format);
    } catch (err) {
      logger.error(`Failed to warmup feed ${showId}/${format}: ${err}`);
    }
  }
}

export async function getFeedCacheStats(): Promise<{
  total: number;
  byFormat: Record<string, number>;
  expired: number;
}> {
  const caches = await prisma.feedCache.findMany();
  const now = new Date();
  const byFormat: Record<string, number> = {};
  let expired = 0;

  for (const cache of caches) {
    byFormat[cache.format] = (byFormat[cache.format] || 0) + 1;
    if (cache.expiresAt < now) expired++;
  }

  return {
    total: caches.length,
    byFormat,
    expired
  };
}
