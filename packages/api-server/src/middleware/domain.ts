import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@podcast/shared';

const prisma = new PrismaClient();

export interface DomainRequest extends Request {
  show?: any;
  isCustomDomain?: boolean;
}

const DEFAULT_DOMAIN = process.env.DEFAULT_DOMAIN || 'localhost';
const CDN_DOMAIN = process.env.CDN_DOMAIN || 'cdn.podcast-host.com';

export const domainMiddleware = async (req: DomainRequest, res: Response, next: NextFunction) => {
  try {
    const host = req.hostname;
    
    if (host === DEFAULT_DOMAIN || host === 'localhost' || host.endsWith('localhost')) {
      return next();
    }

    if (host.startsWith('api.') || host.startsWith('feed.') || host.startsWith('media.')) {
      return next();
    }

    const show = await prisma.show.findFirst({
      where: {
        customDomain: host,
        customDomainVerified: true,
        blocked: false
      },
      select: {
        id: true,
        title: true,
        slug: true,
        customDomain: true,
        themeId: true,
        themeConfig: true
      }
    });

    if (show) {
      req.show = show;
      req.isCustomDomain = true;
      
      res.setHeader('X-Podcast-Show', show.slug);
      res.setHeader('X-Podcast-Theme', show.themeId || 'light');
    }

    next();
  } catch (err) {
    console.error('Domain middleware error:', err);
    next();
  }
};

export const verifyDomainDNS = async (domain: string, showId: string): Promise<{ verified: boolean; records: any }> => {
  try {
    const dns = require('dns').promises;
    
    let cnameVerified = false;
    let txtVerified = false;
    let cnameRecords: string[] = [];
    let txtRecords: string[] = [];

    try {
      cnameRecords = await dns.resolveCname(domain);
      cnameVerified = cnameRecords.some(r => r === CDN_DOMAIN || r.endsWith(CDN_DOMAIN));
    } catch (e) {
      cnameVerified = false;
    }

    try {
      const txtResults = await dns.resolveTxt(`_podcast.${domain}`);
      txtRecords = txtResults.flat();
      const expectedValue = `podcast-verification=${showId}`;
      txtVerified = txtRecords.some(r => r.includes(expectedValue));
    } catch (e) {
      txtVerified = false;
    }

    return {
      verified: cnameVerified && txtVerified,
      records: {
        cname: cnameRecords,
        txt: txtRecords
      }
    };
  } catch (err) {
    console.error('DNS verification error:', err);
    return {
      verified: false,
      records: {}
    };
  }
};

export const checkDomainAvailability = async (domain: string, excludeShowId?: string): Promise<boolean> => {
  const existing = await prisma.show.findFirst({
    where: {
      customDomain: domain,
      id: excludeShowId ? { not: excludeShowId } : undefined
    }
  });
  
  return !existing;
};
