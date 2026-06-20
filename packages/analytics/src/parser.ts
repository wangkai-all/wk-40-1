import UAParser from 'ua-parser-js';
import { Reader } from 'maxmind';
import fs from 'fs';
import path from 'path';
import { logger } from './logger';

let geoIpReader: Reader<any> | null = null;

const GEOIP_DB_PATH = process.env.GEOIP_DB_PATH || './GeoLite2-City.mmdb';

export function initGeoIP() {
  try {
    if (fs.existsSync(GEOIP_DB_PATH)) {
      const dbBuffer = fs.readFileSync(GEOIP_DB_PATH);
      geoIpReader = new Reader(dbBuffer);
      logger.info('GeoIP database loaded successfully');
    } else {
      logger.warn('GeoIP database not found, geolocation will be unavailable');
    }
  } catch (err) {
    logger.error(`Failed to load GeoIP database: ${err}`);
  }
}

export interface UserAgentInfo {
  browser: string;
  os: string;
  deviceType: string;
  app: string;
}

export interface GeoInfo {
  country: string;
  city: string;
  latitude: number;
  longitude: number;
}

export function parseUserAgent(userAgent: string): UserAgentInfo {
  if (!userAgent) {
    return { browser: 'unknown', os: 'unknown', deviceType: 'unknown', app: 'unknown' };
  }

  const parser = new UAParser(userAgent);
  const result = parser.getResult();

  let app = 'unknown';
  const uaLower = userAgent.toLowerCase();

  if (uaLower.includes('podcast') || uaLower.includes('castbox') || uaLower.includes('pocket casts')) {
    app = 'Podcast App';
  } else if (uaLower.includes('applecoremedia') || uaLower.includes('itunes')) {
    app = 'Apple Podcasts';
  } else if (uaLower.includes('spotify')) {
    app = 'Spotify';
  } else if (uaLower.includes('google')) {
    app = 'Google Podcasts';
  } else if (uaLower.includes('overcast')) {
    app = 'Overcast';
  } else if (uaLower.includes('castro')) {
    app = 'Castro';
  } else if (uaLower.includes('downcast')) {
    app = 'Downcast';
  } else if (uaLower.includes('antennapod')) {
    app = 'AntennaPod';
  } else if (uaLower.includes('chrome') || uaLower.includes('firefox') || uaLower.includes('safari')) {
    app = 'Web Browser';
  }

  let deviceType = 'unknown';
  if (result.device.type) {
    deviceType = result.device.type;
  } else if (uaLower.includes('mobile') || uaLower.includes('android') || uaLower.includes('iphone')) {
    deviceType = 'mobile';
  } else if (uaLower.includes('tablet') || uaLower.includes('ipad')) {
    deviceType = 'tablet';
  } else {
    deviceType = 'desktop';
  }

  return {
    browser: result.browser.name || 'unknown',
    os: result.os.name || 'unknown',
    deviceType,
    app
  };
}

export function parseIP(ip: string): GeoInfo | null {
  if (!geoIpReader || !ip || ip === '::1' || ip === '127.0.0.1') {
    return null;
  }

  try {
    const result = geoIpReader.get(ip);
    if (!result) return null;

    return {
      country: result.country?.iso_code || result.registered_country?.iso_code || 'unknown',
      city: result.city?.names?.en || 'unknown',
      latitude: result.location?.latitude || 0,
      longitude: result.location?.longitude || 0
    };
  } catch (err) {
    logger.debug(`Failed to parse IP ${ip}: ${err}`);
    return null;
  }
}

export function normalizeIP(ip: string): string {
  if (ip.includes('::ffff:')) {
    return ip.replace('::ffff:', '');
  }
  return ip;
}

export { geoIpReader };
