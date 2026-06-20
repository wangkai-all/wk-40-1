import express from 'express';
import { PrismaClient, UserRole } from '@podcast/shared';
import { authMiddleware, AuthRequest } from '../auth';
import { logger } from '../logger';

const prisma = new PrismaClient();
const router = express.Router();

router.get('/show/:showId', async (req, res) => {
  try {
    const { showId } = req.params;

    const sponsors = await prisma.sponsor.findMany({
      where: {
        showId,
        isActive: true,
        OR: [
          { startsAt: null },
          { startsAt: { lte: new Date() } }
        ],
        OR: [
          { endsAt: null },
          { endsAt: { gte: new Date() } }
        ]
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ success: true, sponsors });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get sponsors' });
  }
});

router.get('/mine', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const userShows = await prisma.show.findMany({
      where: { userId: req.user!.id },
      select: { id: true }
    });
    const showIds = userShows.map(s => s.id);

    const sponsors = await prisma.sponsor.findMany({
      where: { showId: { in: showIds } },
      include: {
        show: { select: { id: true, title: true, slug: true } },
        _count: { select: { placements: true } }
      },
      orderBy: { createdAt: 'desc' }
    });

    res.json({ success: true, sponsors });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get sponsors' });
  }
});

router.get('/:id', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const sponsor = await prisma.sponsor.findUnique({
      where: { id },
      include: {
        show: true,
        placements: { include: { episode: true } }
      }
    });

    if (!sponsor) {
      return res.status(404).json({ error: 'Sponsor not found' });
    }

    if (sponsor.show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    res.json({ success: true, sponsor });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get sponsor' });
  }
});

router.post('/', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { showId, name, websiteUrl, logoUrl, description, affiliateCode, startsAt, endsAt } = req.body;

    if (!showId || !name) {
      return res.status(400).json({ error: 'Show ID and name are required' });
    }

    const show = await prisma.show.findUnique({ where: { id: showId } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const sponsor = await prisma.sponsor.create({
      data: {
        showId,
        name,
        websiteUrl,
        logoUrl,
        description,
        affiliateCode,
        startsAt: startsAt ? new Date(startsAt) : null,
        endsAt: endsAt ? new Date(endsAt) : null
      }
    });

    logger.info(`Sponsor created: ${sponsor.id} by user ${req.user!.id}`);

    res.json({ success: true, sponsor });

  } catch (err) {
    logger.error(`Create sponsor error: ${err}`);
    res.status(500).json({ error: 'Failed to create sponsor' });
  }
});

router.put('/:id', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const data = req.body;

    const sponsor = await prisma.sponsor.findUnique({
      where: { id },
      include: { show: true }
    });

    if (!sponsor) {
      return res.status(404).json({ error: 'Sponsor not found' });
    }

    if (sponsor.show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const updated = await prisma.sponsor.update({
      where: { id },
      data: {
        ...data,
        startsAt: data.startsAt ? new Date(data.startsAt) : undefined,
        endsAt: data.endsAt ? new Date(data.endsAt) : undefined
      }
    });

    res.json({ success: true, sponsor: updated });

  } catch (err) {
    res.status(500).json({ error: 'Failed to update sponsor' });
  }
});

router.delete('/:id', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const sponsor = await prisma.sponsor.findUnique({
      where: { id },
      include: { show: true }
    });

    if (!sponsor) {
      return res.status(404).json({ error: 'Sponsor not found' });
    }

    if (sponsor.show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await prisma.sponsor.delete({ where: { id } });

    res.json({ success: true });

  } catch (err) {
    res.status(500).json({ error: 'Failed to delete sponsor' });
  }
});

export default router;
