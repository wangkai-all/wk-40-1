import express from 'express';
import { PrismaClient, UserRole, EpisodeStatus } from '@podcast/shared';
import { createEpisodeSchema, paginationSchema, generateSlug } from '@podcast/shared';
import { authMiddleware, AuthRequest } from '../auth';
import { logger } from '../logger';
import Redis from 'ioredis';

const prisma = new PrismaClient();
const router = express.Router();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

router.get('/show/:showId', async (req, res) => {
  try {
    const { showId } = req.params;
    const { page, limit } = paginationSchema.parse(req.query);
    const status = req.query.status as EpisodeStatus | undefined;

    const where: any = { showId };
    if (status) where.status = status;
    else where.status = EpisodeStatus.PUBLISHED;
    where.publishAt = { lte: new Date() };

    const [episodes, total] = await Promise.all([
      prisma.episode.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { publishAt: 'desc' },
        include: {
          media: true,
          chapters: { orderBy: { startTime: 'asc' } },
          _count: { select: { comments: { where: { status: 'APPROVED' } } } }
        }
      }),
      prisma.episode.count({ where })
    ]);

    res.json({
      success: true,
      data: episodes,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get episodes' });
  }
});

router.get('/:showSlug/:episodeSlug', async (req, res) => {
  try {
    const { showSlug, episodeSlug } = req.params;

    const episode = await prisma.episode.findFirst({
      where: {
        slug: episodeSlug,
        show: { slug: showSlug },
        status: EpisodeStatus.PUBLISHED,
        publishAt: { lte: new Date() }
      },
      include: {
        show: true,
        media: true,
        chapters: { orderBy: { startTime: 'asc' } },
        sponsorPlacements: { include: { sponsor: true } },
        _count: { select: { comments: { where: { status: 'APPROVED' } } } }
      }
    });

    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }

    res.json({ success: true, episode });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get episode' });
  }
});

router.get('/id/:id', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const episode = await prisma.episode.findUnique({
      where: { id },
      include: {
        show: true,
        media: true,
        chapters: { orderBy: { startTime: 'asc' } },
        sponsorPlacements: { include: { sponsor: true } }
      }
    });

    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }

    if (episode.show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    res.json({ success: true, episode });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get episode' });
  }
});

router.post('/', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const body = createEpisodeSchema.parse(req.body);

    const show = await prisma.show.findUnique({ where: { id: body.showId } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const existing = await prisma.episode.findUnique({
      where: { showId_slug: { showId: body.showId, slug: body.slug } }
    });
    if (existing) {
      return res.status(400).json({ error: 'Slug already exists for this show' });
    }

    const episode = await prisma.episode.create({
      data: {
        showId: body.showId,
        title: body.title,
        slug: body.slug || generateSlug(body.title),
        description: body.description,
        shownotes: body.shownotes,
        duration: body.duration,
        publishAt: body.publishAt,
        status: body.status,
        explicit: body.explicit,
        episodeNumber: body.episodeNumber,
        seasonNumber: body.seasonNumber,
        episodeType: body.episodeType,
        coverImageUrl: body.coverImageUrl,
        chapters: body.chapters ? {
          create: body.chapters
        } : undefined,
        sponsorPlacements: body.sponsorPlacements ? {
          create: body.sponsorPlacements
        } : undefined
      },
      include: {
        chapters: true,
        sponsorPlacements: true
      }
    });

    logger.info(`Episode created: ${episode.id} by user ${req.user!.id}`);

    if (body.status === EpisodeStatus.PUBLISHED) {
      redis.publish('feed:invalidate', JSON.stringify({ showId: body.showId }));
    }

    res.json({ success: true, episode });

  } catch (err: any) {
    if (err.name === 'ZodError') {
      return res.status(400).json({ error: 'Validation failed', details: err.errors });
    }
    logger.error(`Create episode error: ${err}`);
    res.status(500).json({ error: 'Failed to create episode' });
  }
});

router.put('/:id', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const body = createEpisodeSchema.partial().parse(req.body);

    const episode = await prisma.episode.findUnique({
      where: { id },
      include: { show: true }
    });

    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }

    if (episode.show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const { chapters, sponsorPlacements, ...updateData } = body as any;

    const updated = await prisma.episode.update({
      where: { id },
      data: {
        ...updateData,
        chapters: chapters ? {
          deleteMany: {},
          create: chapters
        } : undefined,
        sponsorPlacements: sponsorPlacements ? {
          deleteMany: {},
          create: sponsorPlacements
        } : undefined
      },
      include: {
        chapters: { orderBy: { startTime: 'asc' } },
        sponsorPlacements: { include: { sponsor: true } }
      }
    });

    redis.publish('feed:invalidate', JSON.stringify({ showId: episode.showId }));

    res.json({ success: true, episode: updated });

  } catch (err: any) {
    if (err.name === 'ZodError') {
      return res.status(400).json({ error: 'Validation failed', details: err.errors });
    }
    res.status(500).json({ error: 'Failed to update episode' });
  }
});

router.delete('/:id', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const episode = await prisma.episode.findUnique({
      where: { id },
      include: { show: true }
    });

    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }

    if (episode.show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await prisma.episode.delete({ where: { id } });

    redis.publish('feed:invalidate', JSON.stringify({ showId: episode.showId }));

    res.json({ success: true });

  } catch (err) {
    res.status(500).json({ error: 'Failed to delete episode' });
  }
});

router.post('/:id/publish', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const episode = await prisma.episode.findUnique({
      where: { id },
      include: { show: true, media: true }
    });

    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }

    if (episode.show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (!episode.media || episode.media.status !== 'DISTRIBUTED') {
      return res.status(400).json({ error: 'Media not ready for publishing' });
    }

    const updated = await prisma.episode.update({
      where: { id },
      data: {
        status: EpisodeStatus.PUBLISHED,
        publishAt: new Date()
      }
    });

    redis.publish('feed:invalidate', JSON.stringify({ showId: episode.showId }));
    redis.publish('episode:published', JSON.stringify({ episodeId: id, showId: episode.showId }));

    res.json({ success: true, episode: updated });

  } catch (err) {
    res.status(500).json({ error: 'Failed to publish episode' });
  }
});

router.get('/:id/chapters', async (req, res) => {
  try {
    const { id } = req.params;

    const episode = await prisma.episode.findUnique({
      where: { id },
      include: {
        chapters: { orderBy: { startTime: 'asc' } },
        show: { select: { slug: true } }
      }
    });

    if (!episode || episode.status !== EpisodeStatus.PUBLISHED) {
      return res.status(404).json({ error: 'Episode not found' });
    }

    res.json({
      success: true,
      version: '1.2.0',
      chapters: episode.chapters.map(ch => ({
        startTime: ch.startTime,
        endTime: ch.endTime,
        title: ch.title,
        description: ch.description,
        url: ch.url,
        image: ch.imageUrl
      }))
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get chapters' });
  }
});

export default router;
