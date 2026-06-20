import express from 'express';
import Redis from 'ioredis';
import { logger } from './logger';
import { ensureDirs } from './config';
import routes from './routes';
import './queue';

const app = express();
const PORT = process.env.MEDIA_PORT || 3002;
const HOST = process.env.MEDIA_HOST || '0.0.0.0';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

ensureDirs();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  logger.debug(`${req.method} ${req.url}`);
  next();
});

app.use('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'media-pipeline',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

app.use('/api/v1/media', routes);

app.use('/storage', express.static(require('path').join(process.cwd(), 'storage'), {
  setHeaders: (res, filePath) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
}));

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error(`Error: ${err.message}`);
  res.status(500).json({ error: err.message });
});

const server = app.listen(Number(PORT), HOST, () => {
  logger.info(`Media Pipeline service running on http://${HOST}:${PORT}`);
  redis.publish('service:start', JSON.stringify({
    service: 'media-pipeline',
    port: PORT,
    timestamp: new Date().toISOString()
  }));
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  server.close(() => {
    redis.quit();
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  server.close(() => {
    redis.quit();
    process.exit(0);
  });
});

export default app;
