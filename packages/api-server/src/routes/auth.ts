import express from 'express';
import { PrismaClient, UserRole } from '@podcast/shared';
import { verifyPassword, hashPassword, generateSlug } from '@podcast/shared';
import { authMiddleware, generateToken, AuthRequest } from './auth';
import { logger } from './logger';

const prisma = new PrismaClient();
const router = express.Router();

router.post('/register', async (req, res) => {
  try {
    const { email, username, password, displayName } = req.body;

    if (!email || !username || !password) {
      return res.status(400).json({ error: 'Email, username, and password are required' });
    }

    const existingUser = await prisma.user.findFirst({
      where: { OR: [{ email }, { username }] }
    });

    if (existingUser) {
      return res.status(400).json({ error: 'Email or username already exists' });
    }

    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: {
        email,
        username,
        passwordHash,
        displayName: displayName || username,
        role: UserRole.USER
      }
    });

    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      username: user.username
    });

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        role: user.role
      }
    });

  } catch (err) {
    logger.error(`Registration error: ${err}`);
    res.status(500).json({ error: 'Registration failed' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await prisma.user.findFirst({
      where: { OR: [{ email }, { username: email }] }
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    const token = generateToken({
      id: user.id,
      email: user.email,
      role: user.role,
      username: user.username
    });

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        avatarUrl: user.avatarUrl,
        bio: user.bio
      }
    });

  } catch (err) {
    logger.error(`Login error: ${err}`);
    res.status(500).json({ error: 'Login failed' });
  }
});

router.get('/me', authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt
      }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get user' });
  }
});

router.put('/me', authMiddleware(), async (req: AuthRequest, res) => {
  try {
    const { displayName, avatarUrl, bio, newPassword, currentPassword } = req.body;

    const data: any = {};
    if (displayName !== undefined) data.displayName = displayName;
    if (avatarUrl !== undefined) data.avatarUrl = avatarUrl;
    if (bio !== undefined) data.bio = bio;

    if (newPassword && currentPassword) {
      const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
      if (!user) return res.status(404).json({ error: 'User not found' });

      const valid = await verifyPassword(currentPassword, user.passwordHash);
      if (!valid) {
        return res.status(401).json({ error: 'Current password is incorrect' });
      }

      data.passwordHash = await hashPassword(newPassword);
    }

    const user = await prisma.user.update({
      where: { id: req.user!.id },
      data
    });

    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        bio: user.bio
      }
    });

  } catch (err) {
    logger.error(`Update profile error: ${err}`);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

router.post('/api-keys', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { name, permissions, expiresAt } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    const key = 'pk_' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);

    const apiKey = await prisma.apiKey.create({
      data: {
        userId: req.user!.id,
        name,
        key,
        permissions: permissions || ['read', 'write'],
        expiresAt: expiresAt ? new Date(expiresAt) : null
      }
    });

    res.json({
      success: true,
      apiKey: {
        id: apiKey.id,
        name: apiKey.name,
        key: apiKey.key,
        permissions: apiKey.permissions,
        expiresAt: apiKey.expiresAt,
        createdAt: apiKey.createdAt
      }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to create API key' });
  }
});

router.get('/api-keys', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const apiKeys = await prisma.apiKey.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      apiKeys: apiKeys.map(k => ({
        id: k.id,
        name: k.name,
        key: k.key.substring(0, 4) + '...',
        permissions: k.permissions,
        expiresAt: k.expiresAt,
        createdAt: k.createdAt,
        lastUsedAt: k.lastUsedAt
      }))
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get API keys' });
  }
});

router.delete('/api-keys/:id', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;

    const apiKey = await prisma.apiKey.findFirst({
      where: { id, userId: req.user!.id }
    });

    if (!apiKey) {
      return res.status(404).json({ error: 'API key not found' });
    }

    await prisma.apiKey.delete({ where: { id } });

    res.json({ success: true });

  } catch (err) {
    res.status(500).json({ error: 'Failed to delete API key' });
  }
});

export default router;
