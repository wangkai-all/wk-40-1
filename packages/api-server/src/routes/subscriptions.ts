import express from 'express';
import { PrismaClient, UserRole, FeedFormat } from '@podcast/shared';
import { authMiddleware, AuthRequest } from '../auth';
import { logger } from '../logger';
import Redis from 'ioredis';

const prisma = new PrismaClient();
const router = express.Router();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

router.post('/:showId', authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const { showId } = req.params;
    const { feedFormat } = req.body;

    const show = await prisma.show.findUnique({ where: { id: showId } });
    if (!show || show.blocked) {
      return res.status(404).json({ error: 'Show not found' });
    }

    const subscription = await prisma.subscription.upsert({
      where: {
        showId_userId: { showId, userId: req.user!.id }
      },
      create: {
        showId,
        userId: req.user!.id,
        feedFormat: feedFormat || FeedFormat.RSS,
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
        lastSeenAt: new Date()
      },
      update: {
        feedFormat: feedFormat || FeedFormat.RSS,
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
        lastSeenAt: new Date()
      }
    });

    await prisma.analyticsDaily.upsert({
      where: {
        showId_date: {
          showId,
          date: new Date(new Date().setHours(0, 0, 0, 0))
        }
      },
      create: {
        showId,
        date: new Date(new Date().setHours(0, 0, 0, 0)),
        newSubscribers: 1
      },
      update: {
        newSubscribers: { increment: 1 }
      }
    });

    redis.publish('subscription:created', JSON.stringify({
      showId,
      userId: req.user!.id,
      subscriptionId: subscription.id
    }));

    res.json({ success: true, subscription });

  } catch (err) {
    logger.error(`Subscribe error: ${err}`);
    res.status(500).json({ error: 'Failed to subscribe' });
  }
});

router.delete('/:showId', authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const { showId } = req.params;

    await prisma.subscription.deleteMany({
      where: { showId, userId: req.user!.id }
    });

    res.json({ success: true });

  } catch (err) {
    res.status(500).json({ error: 'Failed to unsubscribe' });
  }
});

router.get('/mine', authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const subscriptions = await prisma.subscription.findMany({
      where: { userId: req.user!.id },
      include: {
        show: {
          include: {
            _count: { select: { episodes: { where: { status: 'PUBLISHED' } } } }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ success: true, subscriptions });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get subscriptions' });
  }
});

router.get('/show/:showId/stats', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { showId } = req.params;

    const show = await prisma.show.findUnique({ where: { id: showId } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const total = await prisma.subscription.count({ where: { showId } });
    const newToday = await prisma.subscription.count({
      where: {
        showId,
        createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
      }
    });
    const activeLast7Days = await prisma.subscription.count({
      where: {
        showId,
        lastSeenAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
      }
    });

    res.json({
      success: true,
      stats: { total, newToday, activeLast7Days }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get subscription stats' });
  }
});

export default router;
