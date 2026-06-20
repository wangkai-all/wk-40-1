import express from 'express';
import { PrismaClient, UserRole } from '@podcast/shared';
import { generateSlug, createShowSchema, paginationSchema } from '@podcast/shared';
import { authMiddleware, AuthRequest } from '../auth';
import { logger } from '../logger';
import Redis from 'ioredis';

const prisma = new PrismaClient();
const router = express.Router();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

router.get('/', async (req, res) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);

    const [shows, total] = await Promise.all([
      prisma.show.findMany({
        where: { blocked: false },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: { episodes: { where: { status: 'PUBLISHED' } } }
          }
        }
      }),
      prisma.show.count({ where: { blocked: false } })
    ]);

    res.json({
      success: true,
      data: shows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get shows' });
  }
});

router.get('/mine', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { page, limit } = paginationSchema.parse(req.query);

    const [shows, total] = await Promise.all([
      prisma.show.findMany({
        where: { userId: req.user!.id },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: {
            select: { episodes: true }
          }
        }
      }),
      prisma.show.count({ where: { userId: req.user!.id } })
    ]);

    res.json({
      success: true,
      data: shows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get shows' });
  }
});

router.get('/:identifier', async (req, res) => {
  try {
    const { identifier } = req.params;

    const show = await prisma.show.findFirst({
      where: {
        OR: [{ slug: identifier }, { id: identifier }, { customDomain: identifier }],
        blocked: false
      },
      include: {
        user: {
          select: { id: true, username: true, displayName: true, avatarUrl: true }
        },
        episodes: {
          where: { status: 'PUBLISHED' },
          orderBy: { publishAt: 'desc' },
          take: 10,
          include: { media: true }
        },
        sponsors: {
          where: { isActive: true }
        },
        _count: {
          select: {
            episodes: { where: { status: 'PUBLISHED' } },
            subscriptions: true
          }
        }
      }
    });

    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    res.json({ success: true, show });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get show' });
  }
});

router.post('/', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const body = createShowSchema.parse(req.body);

    const existing = await prisma.show.findUnique({ where: { slug: body.slug } });
    if (existing) {
      return res.status(400).json({ error: 'Slug already exists' });
    }

    const show = await prisma.show.create({
      data: {
        ...body,
        userId: req.user!.id,
        slug: body.slug || generateSlug(body.title)
      }
    });

    logger.info(`Show created: ${show.id} by user ${req.user!.id}`);

    res.json({ success: true, show });

  } catch (err: any) {
    if (err.name === 'ZodError') {
      return res.status(400).json({ error: 'Validation failed', details: err.errors });
    }
    logger.error(`Create show error: ${err}`);
    res.status(500).json({ error: 'Failed to create show' });
  }
});

router.put('/:id', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const body = createShowSchema.partial().parse(req.body);

    const show = await prisma.show.findUnique({ where: { id } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (body.slug && body.slug !== show.slug) {
      const existing = await prisma.show.findUnique({ where: { slug: body.slug } });
      if (existing) {
        return res.status(400).json({ error: 'Slug already exists' });
      }
    }

    const updated = await prisma.show.update({
      where: { id },
      data: body
    });

    redis.publish('feed:invalidate', JSON.stringify({ showId: id }));

    res.json({ success: true, show: updated });

  } catch (err: any) {
    if (err.name === 'ZodError') {
      return res.status(400).json({ error: 'Validation failed', details: err.errors });
    }
    res.status(500).json({ error: 'Failed to update show' });
  }
});

router.delete('/:id', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const show = await prisma.show.findUnique({ where: { id } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await prisma.show.delete({ where: { id } });

    redis.publish('feed:invalidate', JSON.stringify({ showId: id }));

    res.json({ success: true });

  } catch (err) {
    res.status(500).json({ error: 'Failed to delete show' });
  }
});

router.get('/:id/stats', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const show = await prisma.show.findUnique({ where: { id } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const [episodeCount, totalDownloads, subscriberCount, analytics] = await Promise.all([
      prisma.episode.count({ where: { showId: id } }),
      prisma.downloadLog.count({
        where: { episode: { showId: id } }
      }),
      prisma.subscription.count({ where: { showId: id } }),
      prisma.analyticsDaily.findMany({
        where: { showId: id },
        orderBy: { date: 'desc' },
        take: 30
      })
    ]);

    res.json({
      success: true,
      stats: {
        episodeCount,
        totalDownloads,
        subscriberCount,
        analytics
      }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

export default router;
