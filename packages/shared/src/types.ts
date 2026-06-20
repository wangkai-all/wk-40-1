import { z } from 'zod';
import type {
  User, Show, Episode, Chapter, Comment, Sponsor,
  Media, DownloadLog, Subscription, FeedCache,
  UserRole, EpisodeStatus, MediaStatus, CommentStatus, FeedFormat
} from '@prisma/client';

export {
  User, Show, Episode, Chapter, Comment, Sponsor,
  Media, DownloadLog, Subscription, FeedCache,
  UserRole, EpisodeStatus, MediaStatus, CommentStatus, FeedFormat
};

export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AudioMetadata {
  duration: number;
  format: string;
  bitrate: number;
  sampleRate: number;
  channels: number;
  size: number;
  loudness?: number;
  peak?: number;
}

export interface ChapterCreate {
  startTime: number;
  endTime?: number;
  title: string;
  description?: string;
  url?: string;
  imageUrl?: string;
}

export interface SponsorPlacementCreate {
  sponsorId: string;
  position: string;
  startTime?: number;
  endTime?: number;
  customText?: string;
  linkText?: string;
}

export interface EpisodeCreate {
  showId: string;
  title: string;
  slug: string;
  description: string;
  shownotes?: string;
  duration: number;
  publishAt: Date;
  status: EpisodeStatus;
  explicit?: boolean;
  episodeNumber?: number;
  seasonNumber?: number;
  episodeType?: string;
  coverImageUrl?: string;
  chapters?: ChapterCreate[];
  sponsorPlacements?: SponsorPlacementCreate[];
}

export interface ShowCreate {
  title: string;
  slug: string;
  description: string;
  coverImageUrl?: string;
  language?: string;
  category: string;
  subcategory?: string;
  authorName: string;
  authorEmail: string;
  copyright?: string;
  websiteUrl?: string;
  explicit?: boolean;
  customDomain?: string;
  themeConfig?: Record<string, unknown>;
}

export interface FeedConfig {
  format: FeedFormat;
  maxItems: number;
  title?: string;
  description?: string;
  includeChapters?: boolean;
  includeShownotes?: boolean;
}

export interface AnalyticsData {
  date: string;
  downloads: number;
  listens: number;
  subscribers: number;
  newSubscribers: number;
  avgListenTime?: number;
}

export interface TranscodeOptions {
  format: string;
  bitrate: number;
  sampleRate: number;
  channels: number;
  loudnessTarget?: number;
  loudnessRange?: number;
  truePeak?: number;
}

export const createEpisodeSchema = z.object({
  showId: z.string(),
  title: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  description: z.string().min(1),
  shownotes: z.string().optional(),
  duration: z.number().int().positive(),
  publishAt: z.coerce.date(),
  status: z.enum(['DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED']),
  explicit: z.boolean().optional(),
  episodeNumber: z.number().int().positive().optional(),
  seasonNumber: z.number().int().positive().optional(),
  episodeType: z.enum(['full', 'trailer', 'bonus']).optional(),
  coverImageUrl: z.string().url().optional(),
  chapters: z.array(z.object({
    startTime: z.number().int().nonnegative(),
    endTime: z.number().int().positive().optional(),
    title: z.string().min(1).max(255),
    description: z.string().optional(),
    url: z.string().url().optional(),
    imageUrl: z.string().url().optional()
  })).optional(),
  sponsorPlacements: z.array(z.object({
    sponsorId: z.string(),
    position: z.string(),
    startTime: z.number().int().nonnegative().optional(),
    endTime: z.number().int().positive().optional(),
    customText: z.string().optional(),
    linkText: z.string().optional()
  })).optional()
});

export const createShowSchema = z.object({
  title: z.string().min(1).max(255),
  slug: z.string().min(1).max(255),
  description: z.string().min(1),
  coverImageUrl: z.string().url().optional(),
  language: z.string().default('zh-CN'),
  category: z.string().min(1),
  subcategory: z.string().optional(),
  authorName: z.string().min(1),
  authorEmail: z.string().email(),
  copyright: z.string().optional(),
  websiteUrl: z.string().url().optional(),
  explicit: z.boolean().default(false),
  customDomain: z.string().optional(),
  themeConfig: z.record(z.unknown()).optional()
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20)
});
