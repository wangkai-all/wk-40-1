import express from 'express';
import Redis from 'ioredis';
import { PrismaClient, UserRole } from '@podcast/shared';
import { logger } from './logger';
import { initGeoIP, parseUserAgent, parseIP, normalizeIP } from './parser';
import { aggregator } from './aggregator';
import { authMiddleware, AuthRequest } from './auth';

const prisma = new PrismaClient();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const app = express();

const PORT = process.env.ANALYTICS_PORT || 3004;
const HOST = process.env.ANALYTICS_HOST || '0.0.0.0';

initGeoIP();
aggregator.start();

app.use(express.json());

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'analytics',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

app.post('/track/download', async (req, res) => {
  try {
    const { episodeId, bytesSent, range } = req.body;
    const ip = normalizeIP(req.ip || req.headers['x-forwarded-for'] as string || '');
    const userAgent = req.headers['user-agent'] || '';
    const referer = req.headers['referer'] as string || '';

    if (!episodeId) {
      return res.status(400).json({ error: 'episodeId is required' });
    }

    const uaInfo = parseUserAgent(userAgent);
    const geoInfo = parseIP(ip);

    const log = await prisma.downloadLog.create({
      data: {
        episodeId,
        ipAddress: ip,
        userAgent,
        referer,
        range,
        bytesSent: bytesSent ? parseInt(bytesSent) : null,
        country: geoInfo?.country,
        city: geoInfo?.city,
        deviceType: uaInfo.deviceType,
        os: uaInfo.os,
        app: uaInfo.app
      }
    });

    redis.publish('analytics:download', JSON.stringify({
      id: log.id,
      episodeId,
      country: geoInfo?.country,
      deviceType: uaInfo.deviceType,
      app: uaInfo.app,
      timestamp: log.createdAt
    }));

    res.json({ success: true, id: log.id });

  } catch (err) {
    logger.error(`Track download error: ${err}`);
    res.status(500).json({ error: 'Failed to track download' });
  }
});

app.post('/track/listen', async (req, res) => {
  try {
    const { episodeId, currentTime, duration, action } = req.body;
    const ip = normalizeIP(req.ip || req.headers['x-forwarded-for'] as string || '');
    const userAgent = req.headers['user-agent'] || '';

    if (!episodeId) {
      return res.status(400).json({ error: 'episodeId is required' });
    }

    redis.publish('analytics:listen', JSON.stringify({
      episodeId,
      currentTime,
      duration,
      action,
      ip,
      userAgent,
      timestamp: new Date().toISOString()
    }));

    res.json({ success: true });

  } catch (err) {
    logger.error(`Track listen error: ${err}`);
    res.status(500).json({ error: 'Failed to track listen' });
  }
});

app.post('/track/subscription', async (req, res) => {
  try {
    const { showId, userId, action } = req.body;
    const ip = normalizeIP(req.ip || req.headers['x-forwarded-for'] as string || '');
    const userAgent = req.headers['user-agent'] || '';

    if (!showId || !action) {
      return res.status(400).json({ error: 'showId and action are required' });
    }

    redis.publish('analytics:subscription', JSON.stringify({
      showId,
      userId,
      action,
      ip,
      userAgent,
      timestamp: new Date().toISOString()
    }));

    res.json({ success: true });

  } catch (err) {
    res.status(500).json({ error: 'Failed to track subscription' });
  }
});

app.get('/show/:showId/realtime', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { showId } = req.params;

    const show = await prisma.show.findUnique({ where: { id: showId } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const now = new Date();
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [lastHour, last24Hours, topEpisodes] = await Promise.all([
      prisma.downloadLog.count({
        where: {
          episode: { showId },
          createdAt: { gte: oneHourAgo }
        }
      }),
      prisma.downloadLog.count({
        where: {
          episode: { showId },
          createdAt: { gte: twentyFourHoursAgo }
        }
      }),
      prisma.episode.findMany({
        where: { showId },
        orderBy: { downloadLogs: { _count: 'desc' } },
        take: 5,
        include: {
          _count: {
            select: {
              downloadLogs: {
                where: { createdAt: { gte: twentyFourHoursAgo } }
              }
            }
          }
        }
      })
    ]);

    const lastDownload = await prisma.downloadLog.findFirst({
      where: { episode: { showId } },
      orderBy: { createdAt: 'desc' },
      include: { episode: { select: { title: true } } }
    });

    res.json({
      success: true,
      realtime: {
        lastHour,
        last24Hours,
        topEpisodes: topEpisodes.map(ep => ({
          id: ep.id,
          title: ep.title,
          downloads: ep._count.downloadLogs
        })),
        lastDownload: lastDownload ? {
          episode: lastDownload.episode.title,
          country: lastDownload.country,
          app: lastDownload.app,
          time: lastDownload.createdAt
        } : null
      }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get realtime stats' });
  }
});

app.post('/show/:showId/backfill', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { showId } = req.params;
    const { days = 90 } = req.body;

    const show = await prisma.show.findUnique({ where: { id: showId } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await aggregator.backfillData(showId, days);

    res.json({ success: true, message: `Backfilled ${days} days of data` });

  } catch (err) {
    res.status(500).json({ error: 'Failed to backfill data' });
  }
});

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error(`Error: ${err.message}`);
  res.status(500).json({ error: err.message });
});

const server = app.listen(Number(PORT), HOST, () => {
  logger.info(`Analytics service running on http://${HOST}:${PORT}`);
  redis.publish('service:start', JSON.stringify({
    service: 'analytics',
    port: PORT,
    timestamp: new Date().toISOString()
  }));
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  aggregator.stop();
  server.close(() => {
    redis.quit();
    prisma.$disconnect();
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  aggregator.stop();
  server.close(() => {
    redis.quit();
    prisma.$disconnect();
    process.exit(0);
  });
});

export default app;
