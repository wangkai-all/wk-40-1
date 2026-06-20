import ffmpeg from 'fluent-ffmpeg';
import path from 'path';
import fs from 'fs';
import { TranscodeOptions, AudioMetadata } from '@podcast/shared';
import { logger } from './logger';
import { FFMPEG_PATH, getOutputFilename } from './config';

ffmpeg.setFfmpegPath(FFMPEG_PATH);

export interface TranscodeResult {
  success: boolean;
  outputPath: string;
  metadata: AudioMetadata;
  error?: string;
}

export async function transcodeAudio(
  inputPath: string,
  outputDir: string,
  options: TranscodeOptions
): Promise<TranscodeResult> {
  return new Promise((resolve) => {
    const outputFilename = getOutputFilename(inputPath, options);
    const outputPath = path.join(outputDir, outputFilename);

    logger.info(`Starting transcode: ${inputPath} -> ${outputPath}`);

    const command = ffmpeg(inputPath)
      .audioCodec(options.format === 'mp3' ? 'libmp3lame' : 'aac')
      .audioBitrate(`${options.bitrate}k`)
      .audioFrequency(options.sampleRate)
      .audioChannels(options.channels)
      .format(options.format);

    command
      .on('start', (commandLine) => {
        logger.debug(`FFmpeg command: ${commandLine}`);
      })
      .on('progress', (progress) => {
        logger.debug(`Transcode progress: ${Math.round(progress.percent || 0)}%`);
      })
      .on('end', async () => {
        try {
          const stats = fs.statSync(outputPath);
          const metadata = await probeOutput(outputPath, options);
          resolve({
            success: true,
            outputPath,
            metadata: { ...metadata, size: stats.size }
          });
        } catch (err) {
          resolve({
            success: false,
            outputPath,
            metadata: {} as AudioMetadata,
            error: err instanceof Error ? err.message : 'Unknown error'
          });
        }
      })
      .on('error', (err) => {
        logger.error(`Transcode failed: ${err.message}`);
        resolve({
          success: false,
          outputPath,
          metadata: {} as AudioMetadata,
          error: err.message
        });
      })
      .save(outputPath);
  });
}

async function probeOutput(outputPath: string, options: TranscodeOptions): Promise<AudioMetadata> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(outputPath, (err, metadata) => {
      if (err) return reject(err);
      const stream = metadata.streams.find(s => s.codec_type === 'audio');
      if (!stream) return reject(new Error('No audio stream in output'));
      resolve({
        duration: Math.floor(metadata.format.duration || 0),
        format: options.format,
        bitrate: options.bitrate,
        sampleRate: options.sampleRate,
        channels: options.channels,
        size: metadata.format.size || 0
      });
    });
  });
}

export async function generateWaveform(inputPath: string, outputPath: string): Promise<boolean> {
  return new Promise((resolve) => {
    ffmpeg(inputPath)
      .audioFilter('showwavespic=s=1000x200:colors=blue')
      .frames(1)
      .on('end', () => resolve(true))
      .on('error', (err) => {
        logger.error(`Waveform generation failed: ${err.message}`);
        resolve(false);
      })
      .save(outputPath);
  });
}

export async function extractThumbnail(inputPath: string, outputPath: string, time: number = 0): Promise<boolean> {
  return new Promise((resolve) => {
    ffmpeg(inputPath)
      .seekInput(time)
      .frames(1)
      .on('end', () => resolve(true))
      .on('error', (err) => {
        logger.error(`Thumbnail extraction failed: ${err.message}`);
        resolve(false);
      })
      .save(outputPath);
  });
}
