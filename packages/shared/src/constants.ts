export const SUPPORTED_AUDIO_FORMATS = ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac'];

export const DEFAULT_TRANSCODE_OPTIONS = {
  format: 'mp3',
  bitrate: 128,
  sampleRate: 44100,
  channels: 2,
  loudnessTarget: -16,
  loudnessRange: 11,
  truePeak: -1.5
};

export const LOUDNESS_STANDARDS = {
  podcast: { target: -16, range: 11, truePeak: -1.5 },
  spotify: { target: -14, range: 11, truePeak: -1.0 },
  apple: { target: -16, range: 11, truePeak: -1.0 },
  youtube: { target: -14, range: 11, truePeak: -1.0 }
};

export const FEED_CACHE_TTL = process.env.FEED_CACHE_TTL
  ? parseInt(process.env.FEED_CACHE_TTL)
  : 3600;

export const FEED_MAX_ITEMS = process.env.FEED_MAX_ITEMS
  ? parseInt(process.env.FEED_MAX_ITEMS)
  : 100;

export const ITUNES_CATEGORIES = [
  'Arts', 'Business', 'Comedy', 'Education', 'Fiction',
  'Government', 'Health & Fitness', 'History', 'Kids & Family',
  'Leisure', 'Music', 'News', 'Religion & Spirituality',
  'Science', 'Society & Culture', 'Sports', 'Technology',
  'True Crime', 'TV & Film'
];

export const MAX_AUDIO_SIZE = process.env.MAX_AUDIO_SIZE
  ? parseSizeToBytes(process.env.MAX_AUDIO_SIZE)
  : 500 * 1024 * 1024;

function parseSizeToBytes(size: string): number {
  const match = size.match(/^(\d+(?:\.\d+)?)\s*(KB|MB|GB)$/i);
  if (!match) return 500 * 1024 * 1024;
  const value = parseFloat(match[1]);
  const unit = match[2].toUpperCase();
  const multipliers: Record<string, number> = { KB: 1024, MB: 1024 * 1024, GB: 1024 * 1024 * 1024 };
  return Math.floor(value * (multipliers[unit] || 1));
}

export const DEFAULT_THEME = {
  primaryColor: '#3B82F6',
  secondaryColor: '#6366F1',
  accentColor: '#F59E0B',
  backgroundColor: '#FFFFFF',
  textColor: '#1F2937',
  fontFamily: 'system-ui, -apple-system, sans-serif',
  borderRadius: '8px'
};

export const SPONSOR_POSITIONS = [
  'pre-roll',
  'mid-roll',
  'post-roll',
  'custom'
];
