import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { PrismaClient, UserRole } from '@podcast/shared';

const prisma = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-key-change-in-production';

export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: UserRole;
    username: string;
  };
}

export function authMiddleware(requiredRole?: UserRole[]) {
  return async (req: AuthRequest, res: Response, next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const token = authHeader.slice(7);
      const payload = jwt.verify(token, JWT_SECRET) as any;

      const user = await prisma.user.findUnique({
        where: { id: payload.userId }
      });

      if (!user) {
        return res.status(401).json({ error: 'User not found' });
      }

      if (requiredRole && !requiredRole.includes(user.role) && user.role !== UserRole.ADMIN) {
        return res.status(403).json({ error: 'Insufficient permissions' });
      }

      req.user = {
        id: user.id,
        email: user.email,
        role: user.role,
        username: user.username
      };

      next();
    } catch (err) {
      res.status(401).json({ error: 'Invalid token' });
    }
  };
}
