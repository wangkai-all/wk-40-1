import Queue from 'bull';
import Redis from 'ioredis';
import { PrismaClient, MediaStatus } from '@podcast/shared';
import { logger } from './logger';
import { transcodeAudio } from './transcoder';
import { normalizeLoudness, analyzeLoudness, LOUDNESS_STANDARDS } from './loudness';
import { pushToCDN } from './cdn';
import { getStoragePath, getUrlPath, parseTranscodeOptions, probeAudio } from './config';
import { TranscodeOptions } from '@podcast/shared';

const prisma = new PrismaClient();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

const mediaQueue = new Queue('media-processing', {
  redis: process.env.REDIS_URL || 'redis://localhost:6379'
});

export interface MediaJobData {
  episodeId: string;
  filePath: string;
  filename: string;
  options?: Partial<TranscodeOptions>;
}

mediaQueue.process(async (job) => {
  const data = job.data as MediaJobData;
  logger.info(`Processing media job: ${job.id} for episode ${data.episodeId}`);

  try {
    await job.progress(10);
    await updateMediaStatus(data.episodeId, MediaStatus.PROCESSING);

    const metadata = await probeAudio(data.filePath);
    logger.info(`Audio metadata: ${JSON.stringify(metadata)}`);

    const loudnessAnalysis = await analyzeLoudness(data.filePath);
    if (loudnessAnalysis) {
      logger.info(`Loudness analysis: I=${loudnessAnalysis.integratedLoudness} LUFS, LRA=${loudnessAnalysis.loudnessRange}`);
    }

    await job.progress(30);

    const options = parseTranscodeOptions(data.options);
    const storageDir = getStoragePath(data.episodeId, '');

    const loudnessOptions = LOUDNESS_STANDARDS.podcast;
    const normalizeResult = await normalizeLoudness(
      data.filePath,
      storageDir,
      loudnessOptions
    );

    if (!normalizeResult.success) {
      throw new Error(`Loudness normalization failed: ${normalizeResult.error}`);
    }

    await job.progress(60);
    await updateMediaStatus(data.episodeId, MediaStatus.NORMALIZED);

    const transcodeResult = await transcodeAudio(
      normalizeResult.outputPath,
      storageDir,
      options
    );

    if (!transcodeResult.success) {
      throw new Error(`Transcode failed: ${transcodeResult.error}`);
    }

    await job.progress(80);
    await updateMediaStatus(data.episodeId, MediaStatus.TRANSCODED);

    const processedFilename = transcodeResult.outputPath.split('/').pop()!;
    const remotePath = getUrlPath(data.episodeId, processedFilename);
    const cdnResult = await pushToCDN(transcodeResult.outputPath, remotePath);

    if (!cdnResult.success) {
      throw new Error(`CDN push failed: ${cdnResult.error}`);
    }

    await job.progress(95);

    await prisma.media.update({
      where: { episodeId: data.episodeId },
      data: {
        status: MediaStatus.DISTRIBUTED,
        processedUrl: getUrlPath(data.episodeId, processedFilename),
        processedSize: transcodeResult.metadata.size,
        processedFormat: options.format,
        bitrate: options.bitrate,
        sampleRate: options.sampleRate,
        channels: options.channels,
        loudness: normalizeResult.integratedLoudness,
        peak: normalizeResult.truePeak,
        cdnUrl: cdnResult.cdnUrl
      }
    });

    await job.progress(100);
    logger.info(`Media job completed: ${job.id}`);

    return {
      success: true,
      cdnUrl: cdnResult.cdnUrl,
      loudness: normalizeResult.integratedLoudness,
      peak: normalizeResult.truePeak
    };

  } catch (err) {
    logger.error(`Media job failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    await updateMediaStatus(data.episodeId, MediaStatus.FAILED, err instanceof Error ? err.message : 'Unknown error');
    throw err;
  }
});

async function updateMediaStatus(episodeId: string, status: MediaStatus, error?: string) {
  await prisma.media.update({
    where: { episodeId },
    data: {
      status,
      errorMessage: error,
      updatedAt: new Date()
    }
  });
}

export async function createMediaJob(data: MediaJobData): Promise<string> {
  const job = await mediaQueue.add(data, {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000
    }
  });
  return job.id.toString();
}

export async function getJobStatus(jobId: string) {
  const job = await mediaQueue.getJob(jobId);
  if (!job) return null;

  const state = await job.getState();
  const progress = job.progress();

  return {
    jobId,
    state,
    progress,
    data: job.data,
    result: job.returnvalue,
    failedReason: job.failedReason
  };
}

mediaQueue.on('completed', (job, result) => {
  logger.info(`Job ${job.id} completed: ${JSON.stringify(result)}`);
  redis.publish('media:completed', JSON.stringify({ jobId: job.id, ...result }));
});

mediaQueue.on('failed', (job, err) => {
  logger.error(`Job ${job.id} failed: ${err.message}`);
  redis.publish('media:failed', JSON.stringify({ jobId: job.id, error: err.message }));
});

export async function getQueueStats() {
  return {
    waiting: await mediaQueue.getWaitingCount(),
    active: await mediaQueue.getActiveCount(),
    completed: await mediaQueue.getCompletedCount(),
    failed: await mediaQueue.getFailedCount(),
    delayed: await mediaQueue.getDelayedCount()
  };
}

export { mediaQueue };
