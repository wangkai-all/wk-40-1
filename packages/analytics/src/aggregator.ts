import { PrismaClient } from '@podcast/shared';
import { CronJob } from 'cron';
import { logger } from './logger';

const prisma = new PrismaClient();

export class AnalyticsAggregator {
  private hourlyJob: CronJob | null = null;
  private dailyJob: CronJob | null = null;

  start(): void {
    logger.info('Starting analytics aggregator');

    this.hourlyJob = new CronJob(
      '0 * * * *',
      () => this.aggregateHourly(),
      null,
      true,
      'UTC'
    );

    this.dailyJob = new CronJob(
      '0 0 * * *',
      () => this.aggregateDaily(),
      null,
      true,
      'UTC'
    );

    setTimeout(() => this.aggregateDaily(), 5000);
  }

  stop(): void {
    logger.info('Stopping analytics aggregator');
    if (this.hourlyJob) this.hourlyJob.stop();
    if (this.dailyJob) this.dailyJob.stop();
  }

  private async aggregateHourly(): Promise<void> {
    logger.info('Running hourly aggregation');
    try {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

      const shows = await prisma.show.findMany({
        where: { blocked: false },
        select: { id: true }
      });

      for (const show of shows) {
        await this.aggregateShowHourly(show.id, oneHourAgo);
      }
    } catch (err) {
      logger.error(`Hourly aggregation failed: ${err}`);
    }
  }

  private async aggregateDaily(): Promise<void> {
    logger.info('Running daily aggregation');
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const shows = await prisma.show.findMany({
        where: { blocked: false },
        select: { id: true }
      });

      for (const show of shows) {
        await this.aggregateShowDaily(show.id, today);
      }
    } catch (err) {
      logger.error(`Daily aggregation failed: ${err}`);
    }
  }

  private async aggregateShowHourly(showId: string, since: Date): Promise<void> {
    const downloads = await prisma.downloadLog.count({
      where: {
        episode: { showId },
        createdAt: { gte: since }
      }
    });

    const newSubscribers = await prisma.subscription.count({
      where: {
        showId,
        createdAt: { gte: since }
      }
    });

    if (downloads > 0 || newSubscribers > 0) {
      logger.debug(`Hourly stats for show ${showId}: ${downloads} downloads, ${newSubscribers} new subscribers`);
    }
  }

  private async aggregateShowDaily(showId: string, date: Date): Promise<void> {
    const startOfDay = new Date(date);
    const endOfDay = new Date(date);
    endOfDay.setHours(23, 59, 59, 999);

    const [downloads, comments, subscriptions] = await Promise.all([
      prisma.downloadLog.count({
        where: {
          episode: { showId },
          createdAt: { gte: startOfDay, lte: endOfDay }
        }
      }),
      prisma.comment.count({
        where: {
          episode: { showId },
          createdAt: { gte: startOfDay, lte: endOfDay },
          status: 'APPROVED'
        }
      }),
      prisma.subscription.findMany({
        where: { showId },
        select: { createdAt: true, lastSeenAt: true }
      })
    ]);

    const totalSubscribers = subscriptions.length;
    const newSubscribers = subscriptions.filter(
      s => s.createdAt >= startOfDay && s.createdAt <= endOfDay
    ).length;
    const activeSubscribers = subscriptions.filter(
      s => s.lastSeenAt && s.lastSeenAt >= startOfDay
    ).length;

    const avgListenTime = await this.calculateAvgListenTime(showId, startOfDay, endOfDay);

    await prisma.analyticsDaily.upsert({
      where: { showId_date: { showId, date: startOfDay } },
      create: {
        showId,
        date: startOfDay,
        downloads,
        listens: downloads,
        subscribers: totalSubscribers,
        newSubscribers,
        comments,
        avgListenTime
      },
      update: {
        downloads,
        listens: downloads,
        subscribers: totalSubscribers,
        newSubscribers,
        comments,
        avgListenTime
      }
    });

    logger.debug(`Daily stats for show ${showId}: ${downloads} downloads, ${newSubscribers} new subs, ${totalSubscribers} total`);
  }

  private async calculateAvgListenTime(showId: string, start: Date, end: Date): Promise<number | null> {
    const result = await prisma.$queryRaw`
      SELECT AVG(EXTRACT(EPOCH FROM ("updatedAt" - "createdAt"))) as avg_time
      FROM "DownloadLog"
      JOIN "Episode" ON "DownloadLog"."episodeId" = "Episode".id
      WHERE "Episode"."showId" = ${showId}
        AND "DownloadLog"."createdAt" >= ${start}
        AND "DownloadLog"."createdAt" <= ${end}
        AND "bytesSent" IS NOT NULL
    ` as any[];

    if (result[0]?.avg_time !== null && result[0]?.avg_time !== undefined) {
      return parseFloat(result[0].avg_time);
    }
    return null;
  }

  async backfillData(showId: string, days: number = 90): Promise<void> {
    logger.info(`Backfilling ${days} days of data for show ${showId}`);

    for (let i = 0; i < days; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      await this.aggregateShowDaily(showId, date);
    }

    logger.info(`Backfill complete for show ${showId}`);
  }
}

export const aggregator = new AnalyticsAggregator();
