import fs from 'fs';
import path from 'path';
import { logger } from './logger';

export interface CDNConfig {
  enabled: boolean;
  baseUrl: string;
  provider: 's3' | 'cloudflare' | 'qiniu' | 'aliyun' | 'local';
  accessKey?: string;
  secretKey?: string;
  bucket?: string;
  region?: string;
}

export interface CDNPushResult {
  success: boolean;
  cdnUrl: string;
  error?: string;
}

export interface CDNPurgeResult {
  success: boolean;
  error?: string;
}

function getConfig(): CDNConfig {
  return {
    enabled: process.env.CDN_ENABLED === 'true',
    baseUrl: process.env.CDN_BASE_URL || '',
    provider: (process.env.CDN_PROVIDER as CDNConfig['provider']) || 'local'
  };
}

export async function pushToCDN(
  filePath: string,
  remotePath: string
): Promise<CDNPushResult> {
  const config = getConfig();

  if (!config.enabled) {
    logger.info('CDN disabled, skipping push');
    return {
      success: true,
      cdnUrl: getLocalUrl(remotePath)
    };
  }

  logger.info(`Pushing to CDN: ${filePath} -> ${remotePath}`);

  try {
    switch (config.provider) {
      case 's3':
        return await pushToS3(filePath, remotePath, config);
      case 'cloudflare':
        return await pushToCloudflare(filePath, remotePath, config);
      case 'qiniu':
        return await pushToQiniu(filePath, remotePath, config);
      case 'aliyun':
        return await pushToAliyun(filePath, remotePath, config);
      default:
        return {
          success: true,
          cdnUrl: getLocalUrl(remotePath)
        };
    }
  } catch (err) {
    logger.error(`CDN push failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    return {
      success: false,
      cdnUrl: '',
      error: err instanceof Error ? err.message : 'Unknown error'
    };
  }
}

export async function purgeFromCDN(urls: string[]): Promise<CDNPurgeResult> {
  const config = getConfig();

  if (!config.enabled) {
    return { success: true };
  }

  logger.info(`Purging from CDN: ${urls.length} URLs`);

  try {
    switch (config.provider) {
      case 's3':
        return await purgeS3(urls, config);
      case 'cloudflare':
        return await purgeCloudflare(urls, config);
      default:
        return { success: true };
    }
  } catch (err) {
    logger.error(`CDN purge failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown error'
    };
  }
}

async function pushToS3(
  filePath: string,
  remotePath: string,
  config: CDNConfig
): Promise<CDNPushResult> {
  logger.info(`[CDN Placeholder] Would push to S3: ${filePath}`);
  return {
    success: true,
    cdnUrl: `${config.baseUrl}/${remotePath}`
  };
}

async function pushToCloudflare(
  filePath: string,
  remotePath: string,
  config: CDNConfig
): Promise<CDNPushResult> {
  logger.info(`[CDN Placeholder] Would push to Cloudflare R2: ${filePath}`);
  return {
    success: true,
    cdnUrl: `${config.baseUrl}/${remotePath}`
  };
}

async function pushToQiniu(
  filePath: string,
  remotePath: string,
  config: CDNConfig
): Promise<CDNPushResult> {
  logger.info(`[CDN Placeholder] Would push to Qiniu: ${filePath}`);
  return {
    success: true,
    cdnUrl: `${config.baseUrl}/${remotePath}`
  };
}

async function pushToAliyun(
  filePath: string,
  remotePath: string,
  config: CDNConfig
): Promise<CDNPushResult> {
  logger.info(`[CDN Placeholder] Would push to Aliyun OSS: ${filePath}`);
  return {
    success: true,
    cdnUrl: `${config.baseUrl}/${remotePath}`
  };
}

async function purgeS3(urls: string[], config: CDNConfig): Promise<CDNPurgeResult> {
  logger.info(`[CDN Placeholder] Would purge S3: ${urls.length} URLs`);
  return { success: true };
}

async function purgeCloudflare(urls: string[], config: CDNConfig): Promise<CDNPurgeResult> {
  logger.info(`[CDN Placeholder] Would purge Cloudflare: ${urls.length} URLs`);
  return { success: true };
}

function getLocalUrl(remotePath: string): string {
  const baseUrl = process.env.MEDIA_BASE_URL || 'http://localhost:3002';
  return `${baseUrl}/${remotePath.replace(/^\/+/, '')}`;
}

export function getCDNUrl(remotePath: string): string {
  const config = getConfig();
  if (config.enabled) {
    return `${config.baseUrl}/${remotePath.replace(/^\/+/, '')}`;
  }
  return getLocalUrl(remotePath);
}
