export const FEED_CACHE_TTL = process.env.FEED_CACHE_TTL
  ? parseInt(process.env.FEED_CACHE_TTL)
  : 3600;

export const FEED_MAX_ITEMS = process.env.FEED_MAX_ITEMS
  ? parseInt(process.env.FEED_MAX_ITEMS)
  : 100;

export const FEED_ETAG_ENABLED = process.env.FEED_ETAG_ENABLED !== 'false';

export const PUBLIC_SITE_URL = process.env.PUBLIC_SITE_URL || 'http://localhost:5173';
export const MEDIA_BASE_URL = process.env.MEDIA_BASE_URL || 'http://localhost:3002';

export const CACHE_KEY_PREFIX = 'feed:cache:';
export const LOCK_KEY_PREFIX = 'feed:lock:';

export const SCHEDULER_INTERVAL = process.env.SCHEDULER_INTERVAL
  ? parseInt(process.env.SCHEDULER_INTERVAL)
  : 60000;
