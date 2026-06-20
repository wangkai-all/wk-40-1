import express from 'express';
import { PrismaClient, UserRole, CommentStatus } from '@podcast/shared';
import { authMiddleware, AuthRequest } from '../auth';
import { logger } from '../logger';
import Redis from 'ioredis';

const prisma = new PrismaClient();
const router = express.Router();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

router.get('/episode/:episodeId', async (req, res) => {
  try {
    const { episodeId } = req.params;
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    const episode = await prisma.episode.findUnique({ where: { id: episodeId } });
    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }

    const where = {
      episodeId,
      status: CommentStatus.APPROVED,
      parentId: null
    };

    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { id: true, username: true, displayName: true, avatarUrl: true } },
          replies: {
            include: {
              user: { select: { id: true, username: true, displayName: true, avatarUrl: true } }
            },
            where: { status: CommentStatus.APPROVED },
            orderBy: { createdAt: 'asc' }
          }
        }
      }),
      prisma.comment.count({ where })
    ]);

    res.json({
      success: true,
      data: comments,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get comments' });
  }
});

router.post('/', authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const { episodeId, content, parentId } = req.body;

    if (!episodeId || !content || content.trim().length === 0) {
      return res.status(400).json({ error: 'Episode ID and content are required' });
    }

    const episode = await prisma.episode.findUnique({ where: { id: episodeId } });
    if (!episode) {
      return res.status(404).json({ error: 'Episode not found' });
    }

    if (parentId) {
      const parent = await prisma.comment.findUnique({ where: { id: parentId } });
      if (!parent || parent.episodeId !== episodeId) {
        return res.status(404).json({ error: 'Parent comment not found' });
      }
    }

    const autoApprove = req.user!.role === UserRole.ADMIN || req.user!.role === UserRole.CREATOR;

    const comment = await prisma.comment.create({
      data: {
        episodeId,
        userId: req.user!.id,
        parentId: parentId || null,
        content: content.trim(),
        status: autoApprove ? CommentStatus.APPROVED : CommentStatus.PENDING,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent']
      },
      include: {
        user: { select: { id: true, username: true, displayName: true, avatarUrl: true } }
      }
    });

    if (!autoApprove) {
      redis.publish('comment:pending', JSON.stringify({
        commentId: comment.id,
        episodeId,
        userId: req.user!.id
      }));
    }

    res.json({ success: true, comment });

  } catch (err) {
    logger.error(`Create comment error: ${err}`);
    res.status(500).json({ error: 'Failed to create comment' });
  }
});

router.get('/pending', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;

    const userShows = await prisma.show.findMany({
      where: { userId: req.user!.id },
      select: { id: true }
    });
    const showIds = userShows.map(s => s.id);

    const where = {
      episode: { showId: { in: showIds } },
      status: CommentStatus.PENDING
    };

    const [comments, total] = await Promise.all([
      prisma.comment.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'asc' },
        include: {
          episode: { select: { id: true, title: true, slug: true } },
          user: { select: { id: true, username: true, displayName: true, email: true } }
        }
      }),
      prisma.comment.count({ where })
    ]);

    res.json({
      success: true,
      data: comments,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get pending comments' });
  }
});

router.post('/:id/approve', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const comment = await prisma.comment.findUnique({
      where: { id },
      include: { episode: { include: { show: true } } }
    });

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    if (comment.episode.show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const updated = await prisma.comment.update({
      where: { id },
      data: { status: CommentStatus.APPROVED }
    });

    res.json({ success: true, comment: updated });

  } catch (err) {
    res.status(500).json({ error: 'Failed to approve comment' });
  }
});

router.post('/:id/reject', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const comment = await prisma.comment.findUnique({
      where: { id },
      include: { episode: { include: { show: true } } }
    });

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    if (comment.episode.show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const updated = await prisma.comment.update({
      where: { id },
      data: { status: CommentStatus.REJECTED }
    });

    res.json({ success: true, comment: updated });

  } catch (err) {
    res.status(500).json({ error: 'Failed to reject comment' });
  }
});

router.post('/:id/spam', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const comment = await prisma.comment.findUnique({
      where: { id },
      include: { episode: { include: { show: true } } }
    });

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    if (comment.episode.show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const updated = await prisma.comment.update({
      where: { id },
      data: { status: CommentStatus.SPAM }
    });

    res.json({ success: true, comment: updated });

  } catch (err) {
    res.status(500).json({ error: 'Failed to mark as spam' });
  }
});

router.delete('/:id', authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const comment = await prisma.comment.findUnique({
      where: { id },
      include: { episode: { include: { show: true } } }
    });

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    const isOwner = comment.userId === req.user!.id;
    const isShowOwner = comment.episode.show.userId === req.user!.id;
    const isAdmin = req.user!.role === UserRole.ADMIN;

    if (!isOwner && !isShowOwner && !isAdmin) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await prisma.comment.delete({ where: { id } });

    res.json({ success: true });

  } catch (err) {
    res.status(500).json({ error: 'Failed to delete comment' });
  }
});

router.post('/bulk-action', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { ids, action } = req.body;

    if (!ids || !Array.isArray(ids) || !action) {
      return res.status(400).json({ error: 'IDs and action are required' });
    }

    const userShows = await prisma.show.findMany({
      where: { userId: req.user!.id },
      select: { id: true }
    });
    const showIds = userShows.map(s => s.id);

    const statusMap: Record<string, CommentStatus> = {
      approve: CommentStatus.APPROVED,
      reject: CommentStatus.REJECTED,
      spam: CommentStatus.SPAM
    };

    if (!statusMap[action]) {
      return res.status(400).json({ error: 'Invalid action' });
    }

    const result = await prisma.comment.updateMany({
      where: {
        id: { in: ids },
        episode: { showId: { in: showIds } }
      },
      data: { status: statusMap[action] }
    });

    res.json({ success: true, updated: result.count });

  } catch (err) {
    res.status(500).json({ error: 'Failed to perform bulk action' });
  }
});

export default router;
