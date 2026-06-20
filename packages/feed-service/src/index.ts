import express from 'express';
import Redis from 'ioredis';
import { logger } from './logger';
import routes from './routes';
import { scheduler } from './scheduler';

const app = express();
const PORT = process.env.FEED_PORT || 3003;
const HOST = process.env.FEED_HOST || '0.0.0.0';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

app.use(express.json());

app.use((req, res, next) => {
  logger.debug(`${req.method} ${req.url}`);
  next();
});

app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'feed-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

app.use('/feeds', routes);

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error(`Error: ${err.message}`);
  res.status(500).json({ error: err.message });
});

scheduler.start();

const server = app.listen(Number(PORT), HOST, () => {
  logger.info(`Feed Service running on http://${HOST}:${PORT}`);
  redis.publish('service:start', JSON.stringify({
    service: 'feed-service',
    port: PORT,
    timestamp: new Date().toISOString()
  }));
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  scheduler.stop();
  server.close(() => {
    redis.quit();
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  scheduler.stop();
  server.close(() => {
    redis.quit();
    process.exit(0);
  });
});

export default app;
