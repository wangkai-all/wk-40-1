import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { PrismaClient, MediaStatus, UserRole } from '@podcast/shared';
import { generateId, MAX_AUDIO_SIZE, SUPPORTED_AUDIO_FORMATS } from '@podcast/shared';
import { logger } from './logger';
import { createMediaJob, getJobStatus, getQueueStats } from './queue';
import { TEMP_PATH, getStoragePath, ensureDirs, getUrlPath, probeAudio } from './config';
import { analyzeLoudness, getLoudnessRecommendation, LOUDNESS_STANDARDS } from './loudness';
import { getCDNUrl } from './cdn';

const prisma = new PrismaClient();
const router = express.Router();

ensureDirs();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(TEMP_PATH, 'uploads');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${generateId('upload_')}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_AUDIO_SIZE
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().slice(1);
    if (SUPPORTED_AUDIO_FORMATS.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported format. Supported formats: ${SUPPORTED_AUDIO_FORMATS.join(', ')}`));
    }
  }
});

function authMiddleware(requiredRole?: UserRole) {
  return async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const token = authHeader.slice(7);
    try {
      const apiKey = await prisma.apiKey.findFirst({
        where: { key: token },
        include: { user: true }
      });

      if (!apiKey) {
        return res.status(401).json({ error: 'Invalid API key' });
      }

      if (apiKey.expiresAt && apiKey.expiresAt < new Date()) {
        return res.status(401).json({ error: 'API key expired' });
      }

      if (requiredRole && apiKey.user.role !== requiredRole && apiKey.user.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      (req as any).user = apiKey.user;
      next();
    } catch (err) {
      res.status(500).json({ error: 'Authentication failed' });
    }
  };
}

router.post('/upload/:episodeId', authMiddleware(UserRole.CREATOR), upload.single('audio'), async (req, res) => {
  try {
    const { episodeId } = req.params;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const episode = await prisma.episode.findUnique({
      where: { id: episodeId },
      include: { show: true }
    });

    if (!episode) {
      fs.unlinkSync(file.path);
      return res.status(404).json({ error: 'Episode not found' });
    }

    if (episode.show.userId !== (req as any).user.id && (req as any).user.role !== UserRole.ADMIN) {
      fs.unlinkSync(file.path);
      return res.status(403).json({ error: 'Not authorized' });
    }

    const metadata = await probeAudio(file.path);

    const ext = path.extname(file.originalname).toLowerCase();
    const originalFilename = `original${ext}`;
    const storagePath = getStoragePath(episodeId, originalFilename);
    fs.copyFileSync(file.path, storagePath);
    fs.unlinkSync(file.path);

    const originalUrl = getUrlPath(episodeId, originalFilename);

    const media = await prisma.media.upsert({
      where: { episodeId },
      create: {
        episodeId,
        originalUrl,
        originalSize: file.size,
        originalFormat: ext.slice(1),
        status: MediaStatus.UPLOADED
      },
      update: {
        originalUrl,
        originalSize: file.size,
        originalFormat: ext.slice(1),
        status: MediaStatus.UPLOADED,
        updatedAt: new Date()
      }
    });

    const jobId = await createMediaJob({
      episodeId,
      filePath: storagePath,
      filename: originalFilename
    });

    res.json({
      success: true,
      media: {
        id: media.id,
        episodeId,
        originalUrl,
        metadata,
        status: MediaStatus.UPLOADED
      },
      jobId
    });

  } catch (err) {
    logger.error(`Upload error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: err instanceof Error ? err.message : 'Upload failed' });
  }
});

router.post('/analyze/:episodeId', authMiddleware(UserRole.CREATOR), async (req, res) => {
  try {
    const { episodeId } = req.params;

    const media = await prisma.media.findUnique({
      where: { episodeId },
      include: { episode: { include: { show: true } } }
    });

    if (!media) {
      return res.status(404).json({ error: 'Media not found' });
    }

    if (media.episode.show.userId !== (req as any).user.id && (req as any).user.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const filePath = getStoragePath(episodeId, `original.${media.originalFormat}`);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Original file not found' });
    }

    const analysis = await analyzeLoudness(filePath);
    if (!analysis) {
      return res.status(500).json({ error: 'Failed to analyze loudness' });
    }

    const recommendation = getLoudnessRecommendation(analysis, LOUDNESS_STANDARDS.podcast.target);

    res.json({
      success: true,
      analysis,
      recommendation,
      standards: LOUDNESS_STANDARDS
    });

  } catch (err) {
    logger.error(`Analysis error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Analysis failed' });
  }
});

router.get('/status/:jobId', authMiddleware(), async (req, res) => {
  try {
    const { jobId } = req.params;
    const status = await getJobStatus(jobId);

    if (!status) {
      return res.status(404).json({ error: 'Job not found' });
    }

    res.json({
      success: true,
      ...status
    });

  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to get status' });
  }
});

router.get('/queue/stats', authMiddleware(UserRole.ADMIN), async (req, res) => {
  try {
    const stats = await getQueueStats();
    res.json({ success: true, stats });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to get stats' });
  }
});

router.get('/download/:episodeId', async (req, res) => {
  try {
    const { episodeId } = req.params;

    const media = await prisma.media.findUnique({
      where: { episodeId },
      include: { episode: { include: { show: true } } }
    });

    if (!media) {
      return res.status(404).json({ error: 'Media not found' });
    }

    if (media.episode.status !== 'PUBLISHED' && media.episode.show.userId !== (req as any).user?.id) {
      return res.status(403).json({ error: 'Episode not published' });
    }

    const filePath = media.cdnUrl || getCDNUrl(media.processedUrl || media.originalUrl);

    await prisma.downloadLog.create({
      data: {
        episodeId,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        referer: req.headers['referer']
      }
    });

    if (media.cdnUrl) {
      res.redirect(media.cdnUrl);
    } else {
      const localPath = getStoragePath(episodeId, media.processedUrl?.split('/').pop() || `original.${media.originalFormat}`);
      if (fs.existsSync(localPath)) {
        res.download(localPath, `${media.episode.slug}.${media.processedFormat || media.originalFormat}`);
      } else {
        res.redirect(filePath);
      }
    }

  } catch (err) {
    logger.error(`Download error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Download failed' });
  }
});

router.get('/stream/:episodeId', async (req, res) => {
  try {
    const { episodeId } = req.params;

    const media = await prisma.media.findUnique({
      where: { episodeId },
      include: { episode: { include: { show: true } } }
    });

    if (!media) {
      return res.status(404).json({ error: 'Media not found' });
    }

    if (media.episode.status !== 'PUBLISHED' && media.episode.show.userId !== (req as any).user?.id) {
      return res.status(403).json({ error: 'Episode not published' });
    }

    const filename = media.processedUrl?.split('/').pop() || `original.${media.originalFormat}`;
    const filePath = getStoragePath(episodeId, filename);

    if (!fs.existsSync(filePath)) {
      if (media.cdnUrl) {
        return res.redirect(media.cdnUrl);
      }
      return res.status(404).json({ error: 'File not found' });
    }

    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    const range = req.headers.range;

    let contentType = 'audio/mpeg';
    if (media.processedFormat === 'm4a' || media.originalFormat === 'm4a') {
      contentType = 'audio/mp4';
    } else if (media.processedFormat === 'ogg' || media.originalFormat === 'ogg') {
      contentType = 'audio/ogg';
    }

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
      const chunksize = (end - start) + 1;
      const file = fs.createReadStream(filePath, { start, end });
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': contentType
      });
      file.pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes'
      });
      fs.createReadStream(filePath).pipe(res);
    }

    await prisma.downloadLog.create({
      data: {
        episodeId,
        ipAddress: req.ip,
        userAgent: req.headers['user-agent'],
        referer: req.headers['referer'],
        range: range || null
      }
    });

  } catch (err) {
    logger.error(`Stream error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    res.status(500).json({ error: err instanceof Error ? err.message : 'Stream failed' });
  }
});

export default router;
