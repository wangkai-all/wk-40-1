import path from 'path';
import fs from 'fs';
import { DEFAULT_TRANSCODE_OPTIONS } from '@podcast/shared';
import { TranscodeOptions, AudioMetadata } from '@podcast/shared';

export const STORAGE_PATH = process.env.STORAGE_PATH
  ? path.resolve(process.env.STORAGE_PATH)
  : path.join(process.cwd(), 'storage');

export const TEMP_PATH = process.env.TEMP_PATH
  ? path.resolve(process.env.TEMP_PATH)
  : path.join(process.cwd(), 'temp');

export const FFMPEG_PATH = process.env.FFMPEG_PATH || 'ffmpeg';

export function ensureDirs() {
  [STORAGE_PATH, TEMP_PATH].forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
}

export function getStoragePath(episodeId: string, filename: string): string {
  const dir = path.join(STORAGE_PATH, 'episodes', episodeId);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return path.join(dir, filename);
}

export function getUrlPath(episodeId: string, filename: string): string {
  return `/media/episodes/${episodeId}/${filename}`;
}

export function parseTranscodeOptions(options?: Partial<TranscodeOptions>): TranscodeOptions {
  return {
    ...DEFAULT_TRANSCODE_OPTIONS,
    ...options
  };
}

export function getOutputFilename(originalName: string, options: TranscodeOptions): string {
  const ext = path.extname(originalName);
  const base = path.basename(originalName, ext);
  return `${base}_${options.bitrate}kbps.${options.format}`;
}

export async function probeAudio(filePath: string): Promise<AudioMetadata> {
  const ffmpeg = await import('fluent-ffmpeg');
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) return reject(err);
      const stream = metadata.streams.find(s => s.codec_type === 'audio');
      if (!stream) return reject(new Error('No audio stream found'));
      resolve({
        duration: Math.floor(metadata.format.duration || 0),
        format: metadata.format.format_name?.split(',')[0] || 'unknown',
        bitrate: Math.floor((stream.bit_rate || metadata.format.bit_rate || 0) / 1000),
        sampleRate: parseInt(stream.sample_rate || '44100'),
        channels: stream.channels || 2,
        size: metadata.format.size || 0
      });
    });
  });
}
