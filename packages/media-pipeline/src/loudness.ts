import ffmpeg from 'fluent-ffmpeg';
import path from 'path';
import { logger } from './logger';
import { FFMPEG_PATH } from './config';

ffmpeg.setFfmpegPath(FFMPEG_PATH);

export interface LoudnessResult {
  success: boolean;
  outputPath: string;
  integratedLoudness: number;
  loudnessRange: number;
  truePeak: number;
  error?: string;
}

export interface LoudnessAnalysis {
  integratedLoudness: number;
  loudnessRange: number;
  truePeak: number;
  threshold: number;
  targetOffset: number;
}

export interface LoudnessOptions {
  target: number;
  range: number;
  truePeak: number;
}

export async function analyzeLoudness(inputPath: string): Promise<LoudnessAnalysis | null> {
  return new Promise((resolve, reject) => {
    const analysis: Partial<LoudnessAnalysis> = {};

    ffmpeg(inputPath)
      .audioFilter('loudnorm=print_format=json')
      .format('null')
      .on('stderr', (line) => {
        try {
          if (line.includes('{') && line.includes('}')) {
            const jsonStr = line.substring(line.indexOf('{'), line.lastIndexOf('}') + 1);
            const data = JSON.parse(jsonStr);
            analysis.integratedLoudness = parseFloat(data['input_i']);
            analysis.loudnessRange = parseFloat(data['input_lra']);
            analysis.truePeak = parseFloat(data['input_tp']);
            analysis.threshold = parseFloat(data['input_thresh']);
            analysis.targetOffset = parseFloat(data['target_offset']);
          }
        } catch (err) {
          logger.debug(`Failed to parse loudness data: ${line}`);
        }
      })
      .on('end', () => {
        if (analysis.integratedLoudness !== undefined) {
          resolve(analysis as LoudnessAnalysis);
        } else {
          resolve(null);
        }
      })
      .on('error', (err) => {
        logger.error(`Loudness analysis failed: ${err.message}`);
        reject(err);
      })
      .output('-')
      .run();
  });
}

export async function normalizeLoudness(
  inputPath: string,
  outputDir: string,
  options: LoudnessOptions
): Promise<LoudnessResult> {
  return new Promise(async (resolve) => {
    const ext = path.extname(inputPath);
    const base = path.basename(inputPath, ext);
    const outputPath = path.join(outputDir, `${base}_normalized${ext}`);

    logger.info(`Starting loudness normalization: ${inputPath}`);
    logger.info(`Target: ${options.target} LUFS, Range: ${options.range}, Peak: ${options.truePeak} dBTP`);

    const filter = `loudnorm=I=${options.target}:LRA=${options.range}:TP=${options.truePeak}:print_format=json`;

    let result: Partial<LoudnessResult> = { outputPath };

    ffmpeg(inputPath)
      .audioFilter(filter)
      .on('start', (commandLine) => {
        logger.debug(`FFmpeg command: ${commandLine}`);
      })
      .on('stderr', (line) => {
        try {
          if (line.includes('{') && line.includes('}')) {
            const jsonStr = line.substring(line.indexOf('{'), line.lastIndexOf('}') + 1);
            const data = JSON.parse(jsonStr);
            result.integratedLoudness = parseFloat(data['output_i'] || data['input_i']);
            result.loudnessRange = parseFloat(data['output_lra'] || data['input_lra']);
            result.truePeak = parseFloat(data['output_tp'] || data['input_tp']);
          }
        } catch (err) {
          logger.debug(`Failed to parse normalization data: ${line}`);
        }
      })
      .on('end', () => {
        logger.info(`Loudness normalization completed`);
        logger.info(`Integrated: ${result.integratedLoudness} LUFS`);
        logger.info(`Loudness Range: ${result.loudnessRange} LU`);
        logger.info(`True Peak: ${result.truePeak} dBTP`);
        resolve({
          success: true,
          outputPath: result.outputPath!,
          integratedLoudness: result.integratedLoudness || 0,
          loudnessRange: result.loudnessRange || 0,
          truePeak: result.truePeak || 0
        });
      })
      .on('error', (err) => {
        logger.error(`Loudness normalization failed: ${err.message}`);
        resolve({
          success: false,
          outputPath: result.outputPath!,
          integratedLoudness: 0,
          loudnessRange: 0,
          truePeak: 0,
          error: err.message
        });
      })
      .save(outputPath);
  });
}

export function getLoudnessRecommendation(analysis: LoudnessAnalysis, target: number): string {
  const diff = Math.abs(analysis.integratedLoudness - target);
  if (diff <= 1) {
    return 'Audio is within recommended loudness range';
  } else if (analysis.integratedLoudness > target) {
    return `Audio is ${diff.toFixed(1)} LUFS too loud, normalization recommended`;
  } else {
    return `Audio is ${diff.toFixed(1)} LUFS too quiet, normalization recommended`;
  }
}
