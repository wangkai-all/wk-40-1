import { CronJob } from 'cron';
import { PrismaClient, EpisodeStatus } from '@podcast/shared';
import { logger } from './logger';
import { invalidateFeedCache, warmupFeed } from './cache';
import { SCHEDULER_INTERVAL } from './config';
import Redis from 'ioredis';

const prisma = new PrismaClient();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

export class ScheduledPublishScheduler {
  private job: CronJob | null = null;
  private intervalId: NodeJS.Timeout | null = null;

  start(): void {
    logger.info('Starting scheduled publish scheduler');

    this.job = new CronJob(
      '* * * * *',
      () => this.checkScheduledEpisodes(),
      null,
      true,
      'UTC'
    );

    this.intervalId = setInterval(
      () => this.checkScheduledEpisodes(),
      SCHEDULER_INTERVAL
    );

    this.checkScheduledEpisodes();

    redis.subscribe('media:completed', (err) => {
      if (err) logger.error('Failed to subscribe to media:completed');
    });

    redis.on('message', (channel, message) => {
      if (channel === 'media:completed') {
        const data = JSON.parse(message);
        this.handleMediaCompleted(data);
      }
    });
  }

  stop(): void {
    logger.info('Stopping scheduled publish scheduler');
    if (this.job) {
      this.job.stop();
      this.job = null;
    }
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    redis.unsubscribe('media:completed');
  }

  private async checkScheduledEpisodes(): Promise<void> {
    try {
      const now = new Date();
      const toPublish = await prisma.episode.findMany({
        where: {
          status: EpisodeStatus.SCHEDULED,
          publishAt: { lte: now }
        },
        include: { show: true, media: true }
      });

      if (toPublish.length === 0) return;

      logger.info(`Found ${toPublish.length} episodes to publish`);

      const showIdsToInvalidate = new Set<string>();

      for (const episode of toPublish) {
        try {
          if (!episode.media || episode.media.status !== 'DISTRIBUTED') {
            logger.warn(`Episode ${episode.id} scheduled but media not ready, skipping`);
            continue;
          }

          await prisma.episode.update({
            where: { id: episode.id },
            data: { status: EpisodeStatus.PUBLISHED }
          });

          logger.info(`Published episode ${episode.id}: ${episode.title}`);
          showIdsToInvalidate.add(episode.showId);

          redis.publish('episode:published', JSON.stringify({
            episodeId: episode.id,
            showId: episode.showId,
            title: episode.title,
            timestamp: now.toISOString()
          }));

        } catch (err) {
          logger.error(`Failed to publish episode ${episode.id}: ${err}`);
        }
      }

      for (const showId of showIdsToInvalidate) {
        try {
          await invalidateFeedCache(showId);
          await warmupFeed(showId);
        } catch (err) {
          logger.error(`Failed to process feed cache for show ${showId}: ${err}`);
        }
      }

    } catch (err) {
      logger.error(`Error in scheduled publish check: ${err}`);
    }
  }

  private async handleMediaCompleted(data: any): Promise<void> {
    try {
      const episode = await prisma.episode.findUnique({
        where: { id: data.jobId?.split(':')[1] || data.episodeId },
        include: { show: true }
      });

      if (!episode) return;

      if (episode.status === EpisodeStatus.SCHEDULED && new Date(episode.publishAt) <= new Date()) {
        logger.info(`Media processing completed for scheduled episode, publishing now`);
        await prisma.episode.update({
          where: { id: episode.id },
          data: { status: EpisodeStatus.PUBLISHED }
        });
        await invalidateFeedCache(episode.showId);
        await warmupFeed(episode.showId);
      }
    } catch (err) {
      logger.error(`Error handling media completed: ${err}`);
    }
  }

  async getUpcomingEpisodes(limit: number = 10): Promise<any[]> {
    return prisma.episode.findMany({
      where: {
        status: EpisodeStatus.SCHEDULED
      },
      include: { show: true },
      orderBy: { publishAt: 'asc' },
      take: limit
    });
  }
}

export const scheduler = new ScheduledPublishScheduler();
