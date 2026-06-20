import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import Redis from 'ioredis';
import { logger } from './logger';
import { apiKeyMiddleware } from './auth';

import authRoutes from './routes/auth';
import showRoutes from './routes/shows';
import episodeRoutes from './routes/episodes';
import commentRoutes from './routes/comments';
import sponsorRoutes from './routes/sponsors';
import subscriptionRoutes from './routes/subscriptions';
import analyticsRoutes from './routes/analytics';
import themeRoutes from './routes/theme';

const app = express();
const PORT = process.env.API_PORT || 3001;
const HOST = process.env.API_HOST || '0.0.0.0';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'https:'],
      mediaSrc: ["'self'", 'https:']
    }
  }
}));

app.use(cors({
  origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:5173', 'http://localhost:5174'],
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false
});
app.use(limiter);

app.use(apiKeyMiddleware());

app.use((req, res, next) => {
  logger.debug(`${req.method} ${req.url} - ${req.ip}`);
  next();
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'api-server',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/shows', showRoutes);
app.use('/api/v1/episodes', episodeRoutes);
app.use('/api/v1/comments', commentRoutes);
app.use('/api/v1/sponsors', sponsorRoutes);
app.use('/api/v1/subscriptions', subscriptionRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/theme', themeRoutes);

app.use('/api/v1/search', async (req, res) => {
  try {
    const { q, type, limit = 20 } = req.query;

    if (!q || typeof q !== 'string' || q.length < 2) {
      return res.status(400).json({ error: 'Search query must be at least 2 characters' });
    }

    const searchTerm = `%${q}%`;
    const results: any = {};

    if (!type || type === 'shows') {
      results.shows = await prisma.show.findMany({
        where: {
          blocked: false,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
            { authorName: { contains: q, mode: 'insensitive' } }
          ]
        },
        take: Number(limit),
        include: {
          _count: { select: { episodes: { where: { status: 'PUBLISHED' } } } }
        }
      });
    }

    if (!type || type === 'episodes') {
      results.episodes = await prisma.episode.findMany({
        where: {
          status: 'PUBLISHED',
          publishAt: { lte: new Date() },
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { description: { contains: q, mode: 'insensitive' } },
            { shownotes: { contains: q, mode: 'insensitive' } }
          ]
        },
        take: Number(limit),
        include: {
          show: { select: { id: true, title: true, slug: true } },
          media: { select: { processedUrl: true, cdnUrl: true } }
        }
      });
    }

    res.json({ success: true, results });

  } catch (err) {
    res.status(500).json({ error: 'Search failed' });
  }
});

app.get('/api/v1/categories', async (req, res) => {
  try {
    const { ITUNES_CATEGORIES } = await import('@podcast/shared');
    res.json({ success: true, categories: ITUNES_CATEGORIES });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get categories' });
  }
});

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error(`Error: ${err.message}`, { stack: err.stack });
  res.status(500).json({ error: 'Internal server error' });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

import { PrismaClient } from '@podcast/shared';
const prisma = new PrismaClient();

const server = app.listen(Number(PORT), HOST, () => {
  logger.info(`API Server running on http://${HOST}:${PORT}`);
  redis.publish('service:start', JSON.stringify({
    service: 'api-server',
    port: PORT,
    timestamp: new Date().toISOString()
  }));
});

redis.subscribe('feed:invalidate', (err) => {
  if (err) logger.error('Failed to subscribe to feed:invalidate');
});

redis.on('message', async (channel, message) => {
  if (channel === 'feed:invalidate') {
    try {
      const data = JSON.parse(message);
      logger.debug(`Feed invalidation requested for show ${data.showId}`);
      await fetch(`${process.env.FEED_SERVICE_URL || 'http://localhost:3003'}/feeds/${data.showId}/invalidate`, {
        method: 'POST',
        headers: { 'x-api-key': process.env.FEED_ADMIN_KEY || '' }
      });
    } catch (err) {
      logger.error(`Failed to invalidate feed: ${err}`);
    }
  }
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    redis.quit();
    prisma.$disconnect();
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    redis.quit();
    prisma.$disconnect();
    process.exit(0);
  });
});

export default app;
