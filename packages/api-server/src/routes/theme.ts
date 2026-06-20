import express from 'express';
import { PrismaClient, UserRole, THEMES, getThemeById, mergeThemeWithCustom, generateThemeCSS } from '@podcast/shared';
import { authMiddleware, AuthRequest } from '../auth';
import { verifyDomainDNS, checkDomainAvailability } from '../middleware/domain';

const prisma = new PrismaClient();
const router = express.Router();

router.get('/list', (_req, res) => {
  res.json({
    success: true,
    themes: Object.values(THEMES).map(t => ({
      id: t.id,
      name: t.name,
      preview: t.colors
    }))
  });
});

router.get('/:showId/css', async (req, res) => {
  try {
    const { showId } = req.params;

    const show = await prisma.show.findFirst({
      where: {
        OR: [{ slug: showId }, { id: showId }, { customDomain: showId }],
        blocked: false
      }
    });

    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    const theme = mergeThemeWithCustom(show.themeId || 'light', show.themeConfig);
    const css = generateThemeCSS(theme);

    res.setHeader('Content-Type', 'text/css');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(css);

  } catch (err) {
    res.status(500).json({ error: 'Failed to get theme CSS' });
  }
});

router.get('/:showId', async (req, res) => {
  try {
    const { showId } = req.params;

    const show = await prisma.show.findFirst({
      where: {
        OR: [{ slug: showId }, { id: showId }, { customDomain: showId }],
        blocked: false
      }
    });

    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    const theme = mergeThemeWithCustom(show.themeId || 'light', show.themeConfig);

    res.json({
      success: true,
      theme,
      themeId: show.themeId,
      customConfig: show.themeConfig
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to get theme' });
  }
});

router.patch('/:showId', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { showId } = req.params;
    const { themeId, themeConfig } = req.body;

    const show = await prisma.show.findUnique({ where: { id: showId } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (themeId && !THEMES[themeId]) {
      return res.status(400).json({ error: 'Invalid theme ID' });
    }

    const updateData: any = {};
    if (themeId) updateData.themeId = themeId;
    if (themeConfig) {
      updateData.themeConfig = {
        ...(show.themeConfig as object || {}),
        ...themeConfig
      };
    }

    const updated = await prisma.show.update({
      where: { id: showId },
      data: updateData
    });

    const mergedTheme = mergeThemeWithCustom(updated.themeId || 'light', updated.themeConfig);

    res.json({
      success: true,
      themeId: updated.themeId,
      theme: mergedTheme,
      customConfig: updated.themeConfig
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to update theme' });
  }
});

router.patch('/:showId/theme-id', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { showId } = req.params;
    const { themeId } = req.body;

    const show = await prisma.show.findUnique({ where: { id: showId } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (!THEMES[themeId]) {
      return res.status(400).json({ error: 'Invalid theme ID' });
    }

    const updated = await prisma.show.update({
      where: { id: showId },
      data: { themeId }
    });

    res.json({
      success: true,
      show: {
        id: updated.id,
        themeId: updated.themeId
      }
    });

  } catch (err) {
    res.status(500).json({ error: 'Failed to update theme' });
  }
});

router.get('/:showId/domain/check', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { showId } = req.params;
    const { domain } = req.query;

    if (!domain) {
      return res.status(400).json({ error: 'Domain is required' });
    }

    const show = await prisma.show.findUnique({ where: { id: showId } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const available = await checkDomainAvailability(domain as string, showId);

    const dnsResult = await verifyDomainDNS(domain as string, showId);

    res.json({
      success: true,
      available,
      dnsVerified: dnsResult.verified,
      records: dnsResult.records,
      dnsConfig: {
        cname: {
          name: domain as string,
          value: process.env.CDN_DOMAIN || 'cdn.podcast-host.com'
        },
        txt: {
          name: `_podcast.${domain}`,
          value: `podcast-verification=${show.id}`
        }
      }
    });

  } catch (err) {
    console.error('Domain check error:', err);
    res.status(500).json({ error: 'Failed to check domain' });
  }
});

router.get('/:showId/domain/verify', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { showId } = req.params;

    const show = await prisma.show.findUnique({ where: { id: showId } });
    if (!show || !show.customDomain) {
      return res.status(404).json({ error: 'Show or custom domain not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const dnsResult = await verifyDomainDNS(show.customDomain, showId);

    if (dnsResult.verified) {
      await prisma.show.update({
        where: { id: showId },
        data: { customDomainVerified: true }
      });
    }

    res.json({
      success: true,
      verified: dnsResult.verified,
      records: dnsResult.records,
      domain: show.customDomain
    });

  } catch (err) {
    console.error('Domain verify error:', err);
    res.status(500).json({ error: 'Failed to verify domain' });
  }
});

router.patch('/:showId/custom-domain', authMiddleware([UserRole.CREATOR]), async (req: AuthRequest, res) => {
  try {
    const { showId } = req.params;
    const { customDomain } = req.body;

    const show = await prisma.show.findUnique({ where: { id: showId } });
    if (!show) {
      return res.status(404).json({ error: 'Show not found' });
    }

    if (show.userId !== req.user!.id && req.user!.role !== UserRole.ADMIN) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (customDomain) {
      const available = await checkDomainAvailability(customDomain, showId);
      if (!available) {
        return res.status(400).json({ error: 'Domain already in use' });
      }

      const dnsResult = await verifyDomainDNS(customDomain, showId);

      const updated = await prisma.show.update({
        where: { id: showId },
        data: {
          customDomain,
          customDomainVerified: dnsResult.verified
        }
      });

      res.json({
        success: true,
        show: {
          id: updated.id,
          customDomain: updated.customDomain,
          customDomainVerified: updated.customDomainVerified
        },
        dnsVerified: dnsResult.verified,
        dnsConfig: {
          cname: {
            name: customDomain,
            value: process.env.CDN_DOMAIN || 'cdn.podcast-host.com'
          },
          txt: {
            name: `_podcast.${customDomain}`,
            value: `podcast-verification=${show.id}`
          }
        }
      });
    } else {
      const updated = await prisma.show.update({
        where: { id: showId },
        data: {
          customDomain: null,
          customDomainVerified: false
        }
      });

      res.json({
        success: true,
        show: {
          id: updated.id,
          customDomain: null,
          customDomainVerified: false
        }
      });
    }

  } catch (err) {
    console.error('Set domain error:', err);
    res.status(500).json({ error: 'Failed to set domain' });
  }
});

export default router;
