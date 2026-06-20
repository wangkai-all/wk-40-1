import express from 'express';
import { PrismaClient, UserRole } from '@podcast/shared';
import { authMiddleware, AuthRequest } from '../auth';

const prisma = new PrismaClient();
const router = express.Router();

router.get('/overview', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const userShows = await prisma.show.findMany({
      where: { userId: req.user!.id },
      select: { id: true, title: true }
    });
    const showIds = userShows.map(s => s.id);

    const [totalEpisodes, totalDownloads, totalSubscribers, pendingComments] = await Promise.all([
      prisma.episode.count({ where: { showId: { in: showIds } } }),
      prisma.downloadLog.count({ where: { episode: { showId: { in: showIds } } } }),
      prisma.subscription.count({ where: { showId: { in: showIds } } }),
      prisma.comment.count({
        where: {
          episode: { showId: { in: showIds } },
          status: 'PENDING'
        }
      })
    ]);

    const recentEpisodes = await prisma.episode.findMany({
      where: { showId: { in: showIds } },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: {
        show: { select: { title: true } },
        _count: { select: { comments: true } }
      }
    });

    const topEpisodes = await prisma.episode.findMany({
      where: { showId: { in: showIds } },
      orderBy: { downloadLogs: { _count: 'desc' } },
      take: 5,
      include: {
        show: { select: { title: true } },
        _count: { select: { downloadLogs: true } }
      }
    });

    res.json({
      success: true,
      overview: {
        shows: userShows,
        totalEpisodes,
        totalDownloads,
        totalSubscribers,
        pendingComments,
        recentEpisodes,
        topEpisodes
      }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get overview' });
  }
});

router.get('/show/:showId', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { showId } = req.params;
    const period = req.query.period as string || '30d';

    const show = await prisma.show.findUnique({ where: { id: showId } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    let days = 30;
    if (period === '7d') days = 7;
    else if (period === '90d') days = 90;
    else if (period === '1y') days = 365;

    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const analytics = await prisma.analyticsDaily.findMany({
      where: {
        showId,
        date: { gte: startDate }
      },
      orderBy: { date: 'asc' }
    });

    const downloadsByCountry = await prisma.$queryRaw`
      SELECT country, COUNT(*) as count
      FROM "DownloadLog"
      JOIN "Episode" ON "DownloadLog"."episodeId" = "Episode".id
      WHERE "Episode"."showId" = ${showId}
        AND "DownloadLog"."createdAt" >= ${startDate}
        AND country IS NOT NULL
      GROUP BY country
      ORDER BY count DESC
      LIMIT 10
    `;

    const downloadsByDevice = await prisma.$queryRaw`
      SELECT "deviceType" as type, COUNT(*) as count
      FROM "DownloadLog"
      JOIN "Episode" ON "DownloadLog"."episodeId" = "Episode".id
      WHERE "Episode"."showId" = ${showId}
        AND "DownloadLog"."createdAt" >= ${startDate}
        AND "deviceType" IS NOT NULL
      GROUP BY "deviceType"
      ORDER BY count DESC
    `;

    const downloadsByApp = await prisma.$queryRaw`
      SELECT app, COUNT(*) as count
      FROM "DownloadLog"
      JOIN "Episode" ON "DownloadLog"."episodeId" = "Episode".id
      WHERE "Episode"."showId" = ${showId}
        AND "DownloadLog"."createdAt" >= ${startDate}
        AND app IS NOT NULL
      GROUP BY app
      ORDER BY count DESC
      LIMIT 10
    `;

    const totalDownloads = analytics.reduce((sum, a) => sum + a.downloads, 0);
    const totalListens = analytics.reduce((sum, a) => sum + a.listens, 0);
    const avgDownloadsPerDay = totalDownloads / days;

    res.json({
      success: true,
      analytics: {
        daily: analytics,
        summary: {
          totalDownloads,
          totalListens,
          avgDownloadsPerDay: Math.round(avgDownloadsPerDay * 100) / 100,
          currentSubscribers: analytics[analytics.length - 1]?.subscribers || 0
        },
        byCountry: downloadsByCountry,
        byDevice: downloadsByDevice,
        byApp: downloadsByApp
      }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get analytics' });
  }
});

router.get('/episode/:episodeId', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { episodeId } = req.params;

    const episode = await prisma.episode.findUnique({
      where: { id: episodeId },
      include: { show: true }
    });

    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }

    if (episode.show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const [totalDownloads, uniqueIPs, downloadsByDate] = await Promise.all([
      prisma.downloadLog.count({ where: { episodeId } }),
      prisma.downloadLog.groupBy({
        by: ['ipAddress'],
        where: { episodeId },
        _count: true
      }),
      prisma.$queryRaw`
        SELECT DATE("createdAt") as date, COUNT(*) as count
        FROM "DownloadLog"
        WHERE "episodeId" = ${episodeId}
        GROUP BY DATE("createdAt")
        ORDER BY date DESC
        LIMIT 30
      `
    ]);

    res.json({
      success: true,
      analytics: {
        episodeId,
        totalDownloads,
        uniqueListeners: uniqueIPs.length,
        downloadsByDate
      }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get episode analytics' });
  }
});

router.get('/download-logs', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;

    const userShows = await prisma.show.findMany({
      where: { userId: req.user!.id },
      select: { id: true }
    });
    const showIds = userShows.map(s => s.id);

    const [logs, total] = await Promise.all([
      prisma.downloadLog.findMany({
        where: { episode: { showId: { in: showIds } } },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          episode: { select: { id: true, title: true, slug: true, showId: true } }
        }
      }),
      prisma.downloadLog.count({ where: { episode: { showId: { in: showIds } } } })
    ]);

    res.json({
      success: true,
      data: logs,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get download logs' });
  }
});

export default router;
