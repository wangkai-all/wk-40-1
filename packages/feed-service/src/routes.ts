import express from 'express';
import { PrismaClient, FeedFormat } from '@podcast/shared';
import { logger } from './logger';
import { getFeed, checkETag, invalidateFeedCache, getFeedCacheStats, regenerateFeed } from './cache';
import { scheduler } from './scheduler';
import { FEED_ETAG_ENABLED } from './config';

const prisma = new PrismaClient();
const router = express.Router();

async function getShowByIdentifier(identifier: string) {
  return prisma.show.findFirst({
    where: {
      OR: [
        { slug: identifier },
        { id: identifier },
        { customDomain: identifier }
      ]
    }
  });
}

router.get('/:identifier/rss', async (req, res) => {
  try {
    const { identifier } = req.params;
    const show = await getShowByIdentifier(identifier);

    if (!show || show.blocked) {
      return res.status(404).json({ error: 'Feed not found' });
    }

    const ifNoneMatch = req.headers['if-none-match'];
    if (await checkETag(show.id, FeedFormat.RSS, ifNoneMatch)) {
      return res.status(304).end();
    }

    const feed = await getFeed(show.id, FeedFormat.RSS, {
      includeChapters: true,
      includeShownotes: true
    });

    res.setHeader('Content-Type', feed.contentType);
    res.setHeader('ETag', feed.etag);
    res.setHeader('Last-Modified', feed.lastModified);
    res.setHeader('Cache-Control', `public, max-age=300, stale-while-revalidate=3600`);
    res.setHeader('X-From-Cache', feed.fromCache.toString());

    res.send(feed.content);

  } catch (err) {
    logger.error(`RSS feed error: ${err}`);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate feed' });
  }
});

router.get('/:identifier/atom', async (req, res) => {
  try {
    const { identifier } = req.params;
    const show = await getShowByIdentifier(identifier);

    if (!show || show.blocked) {
      return res.status(404).json({ error: 'Feed not found' });
    }

    const ifNoneMatch = req.headers['if-none-match'];
    if (await checkETag(show.id, FeedFormat.ATOM, ifNoneMatch)) {
      return res.status(304).end();
    }

    const feed = await getFeed(show.id, FeedFormat.ATOM, {
      includeChapters: true,
      includeShownotes: true
    });

    res.setHeader('Content-Type', feed.contentType);
    res.setHeader('ETag', feed.etag);
    res.setHeader('Last-Modified', feed.lastModified);
    res.setHeader('Cache-Control', `public, max-age=300, stale-while-revalidate=3600`);
    res.setHeader('X-From-Cache', feed.fromCache.toString());

    res.send(feed.content);

  } catch (err) {
    logger.error(`Atom feed error: ${err}`);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate feed' });
  }
});

router.get('/:identifier/json', async (req, res) => {
  try {
    const { identifier } = req.params;
    const show = await getShowByIdentifier(identifier);

    if (!show || show.blocked) {
      return res.status(404).json({ error: 'Feed not found' });
    }

    const ifNoneMatch = req.headers['if-none-match'];
    if (await checkETag(show.id, FeedFormat.JSON, ifNoneMatch)) {
      return res.status(304).end();
    }

    const feed = await getFeed(show.id, FeedFormat.JSON, {
      includeChapters: true,
      includeShownotes: true
    });

    res.setHeader('Content-Type', feed.contentType);
    res.setHeader('ETag', feed.etag);
    res.setHeader('Last-Modified', feed.lastModified);
    res.setHeader('Cache-Control', `public, max-age=300, stale-while-revalidate=3600`);
    res.setHeader('X-From-Cache', feed.fromCache.toString());

    res.send(feed.content);

  } catch (err) {
    logger.error(`JSON feed error: ${err}`);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate feed' });
  }
});

router.get('/:identifier/:format', async (req, res) => {
  try {
    const { identifier, format } = req.params;
    const formatUpper = format.toUpperCase() as FeedFormat;

    if (!Object.values(FeedFormat).includes(formatUpper)) {
      return res.status(400).json({ error: 'Invalid feed format' });
    }

    const show = await getShowByIdentifier(identifier);
    if (!show || show.blocked) {
      return res.status(404).json({ error: 'Feed not found' });
    }

    const ifNoneMatch = req.headers['if-none-match'];
    if (await checkETag(show.id, formatUpper, ifNoneMatch)) {
      return res.status(304).end();
    }

    const feed = await getFeed(show.id, formatUpper, {
      includeChapters: true,
      includeShownotes: true
    });

    res.setHeader('Content-Type', feed.contentType);
    res.setHeader('ETag', feed.etag);
    res.setHeader('Last-Modified', feed.lastModified);
    res.setHeader('Cache-Control', `public, max-age=300, stale-while-revalidate=3600`);
    res.setHeader('X-From-Cache', feed.fromCache.toString());

    res.send(feed.content);

  } catch (err) {
    logger.error(`Feed error: ${err}`);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate feed' });
  }
});

router.post('/:showId/invalidate', async (req, res) => {
  try {
    const { showId } = req.params;
    const apiKey = req.headers['x-api-key'];

    if (apiKey !== process.env.FEED_ADMIN_KEY) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    await invalidateFeedCache(showId);
    res.json({ success: true, message: 'Feed cache invalidated' });

  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to invalidate cache' });
  }
});

router.post('/:showId/regenerate', async (req, res) => {
  try {
    const { showId } = req.params;
    const apiKey = req.headers['x-api-key'];

    if (apiKey !== process.env.FEED_ADMIN_KEY) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const format = (req.query.format as FeedFormat) || FeedFormat.RSS;
    const feed = await regenerateFeed(showId, format);

    res.json({
      success: true,
      etag: feed.etag,
      lastModified: feed.lastModified
    });

  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to regenerate feed' });
  }
});

router.get('/admin/stats', async (req, res) => {
  try {
    const apiKey = req.headers['x-api-key'];
    if (apiKey !== process.env.FEED_ADMIN_KEY) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const stats = await getFeedCacheStats();
    const upcoming = await scheduler.getUpcomingEpisodes(20);

    res.json({
      success: true,
      cache: stats,
      upcomingEpisodes: upcoming,
      etagEnabled: FEED_ETAG_ENABLED
    });

  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to get stats' });
  }
});

router.get('/:showSlug/episodes/:episodeSlug/chapters.json', async (req, res) => {
  try {
    const { showSlug, episodeSlug } = req.params;

    const episode = await prisma.episode.findFirst({
      where: {
        slug: episodeSlug,
        show: { slug: showSlug },
        status: 'PUBLISHED'
      },
      include: { chapters: { orderBy: { startTime: 'asc' } } }
    });

    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }

    res.json({
      version: '1.2.0',
      chapters: episode.chapters.map(ch => ({
        startTime: ch.startTime,
        title: ch.title,
        img: ch.imageUrl,
        url: ch.url
      }))
    });

  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to get chapters' });
  }
});

router.get('/:showSlug/episodes/:episodeSlug/chapters.txt', async (req, res) => {
  try {
    const { showSlug, episodeSlug } = req.params;

    const episode = await prisma.episode.findFirst({
      where: {
        slug: episodeSlug,
        show: { slug: showSlug },
        status: 'PUBLISHED'
      },
      include: { chapters: { orderBy: { startTime: 'asc' } } }
    });

    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }

    const content = episode.chapters.map(ch => {
      const time = formatChapterTime(ch.startTime);
      return `${time} ${ch.title}`;
    }).join('\n');

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(content);

  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to get chapters' });
  }
});

function formatChapterTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) {
    return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default router;
