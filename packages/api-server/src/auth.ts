import { PrismaClient, UserRole } from '@podcast/shared';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { logger } from './logger';

const prisma = new PrismaClient();

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: UserRole;
    username: string;
  };
}

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key-change-in-production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export function generateToken(user: { id: string; email: string; role: UserRole; username: string }): string {
  return jwt.sign(
    { userId: user.id, email: user.email, role: user.role, username: user.username },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

export function verifyToken(token: string): any {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

export function authMiddleware(requiredRole?: UserRole[]) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized', code: 'MISSING_TOKEN' });
      }

      const token = authHeader.slice(7);
      const payload = verifyToken(token);

      if (!payload) {
        return res.status(401).json({ error: 'Invalid or expired token', code: 'INVALID_TOKEN' });
      }

      const user = await prisma.user.findUnique({
        where: { id: payload.userId }
      });

      if (!user) {
        return res.status(401).json({ error: 'User not found', code: 'USER_NOT_FOUND' });
      }

      if (requiredRole && !requiredRole.includes(user.role) && user.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Insufficient permissions', code: 'INSUFFICIENT_PERMISSIONS' });
      }

      req.user = {
        id: user.id,
        email: user.email,
        role: user.role,
        username: user.username
      };

      next();
    } catch (err) {
      logger.error(`Auth error: ${err}`);
      res.status(500).json({ error: 'Authentication failed' });
    }
  };
}

export function apiKeyMiddleware(requiredPermission?: string) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const apiKey = req.headers['x-api-key'] as string;
      if (!apiKey) {
        return next();
      }

      const keyRecord = await prisma.apiKey.findFirst({
        where: { key: apiKey },
        include: { user: true }
      });

      if (!keyRecord) {
        return res.status(401).json({ error: 'Invalid API key' });
      }

      if (keyRecord.expiresAt && keyRecord.expiresAt < new Date()) {
        return res.status(401).json({ error: 'API key expired' });
      }

      if (requiredPermission && !keyRecord.permissions.includes(requiredPermission)) {
        return res.status(403).json({ error: 'API key missing required permission' });
      }

      await prisma.apiKey.update({
        where: { id: keyRecord.id },
        data: { lastUsedAt: new Date() }
      });

      req.user = {
        id: keyRecord.user.id,
        email: keyRecord.user.email,
        role: keyRecord.user.role,
        username: keyRecord.user.username
      };

      next();
    } catch (err) {
      logger.error(`API key auth error: ${err}`);
      res.status(500).json({ error: 'API key authentication failed' });
    }
  };
}
