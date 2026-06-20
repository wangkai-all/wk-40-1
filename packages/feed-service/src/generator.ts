import { create } from 'xmlbuilder2';
import { Show, Episode, Chapter, FeedFormat } from '@podcast/shared';
import { formatRFC822, formatRFC3339, formatDuration, generateETag } from '@podcast/shared';
import { PUBLIC_SITE_URL, MEDIA_BASE_URL, FEED_MAX_ITEMS } from './config';

export interface FeedGenerationOptions {
  format: FeedFormat;
  maxItems?: number;
  includeChapters?: boolean;
  includeShownotes?: boolean;
  customTitle?: string;
  customDescription?: string;
}

export interface FeedResult {
  content: string;
  contentType: string;
  etag: string;
  lastModified: string;
}

function getEnclosureUrl(episode: Episode): string {
  if (episode.media?.cdnUrl) {
    return episode.media.cdnUrl;
  }
  if (episode.media?.processedUrl) {
    return `${MEDIA_BASE_URL}${episode.media.processedUrl}`;
  }
  return `${MEDIA_BASE_URL}/api/v1/media/download/${episode.id}`;
}

function getEpisodeUrl(show: Show, episode: Episode): string {
  return `${PUBLIC_SITE_URL}/${show.slug}/episodes/${episode.slug}`;
}

function getShowUrl(show: Show): string {
  return `${PUBLIC_SITE_URL}/${show.slug}`;
}

function getFeedUrl(show: Show, format: FeedFormat): string {
  return `${PUBLIC_SITE_URL}/feeds/${show.slug}/${format.toLowerCase()}`;
}

function getImageUrl(show: Show | Episode): string | undefined {
  return show.coverImageUrl || undefined;
}

function formatChaptersToPodcastNamespace(chapters: Chapter[]): string {
  return chapters.map(ch => {
    const time = formatDuration(ch.startTime);
    let line = `${time} ${ch.title}`;
    if (ch.url) line += ` ${ch.url}`;
    return line;
  }).join('\n');
}

function formatChaptersToJSON(chapters: Chapter[]): Array<Record<string, unknown>> {
  return chapters.map(ch => ({
    startTime: ch.startTime,
    endTime: ch.endTime,
    title: ch.title,
    description: ch.description,
    url: ch.url,
    image: ch.imageUrl
  }));
}

export async function generateRSSFeed(
  show: Show & { episodes: (Episode & { chapters?: Chapter[]; media?: any })[] },
  options: FeedGenerationOptions
): Promise<FeedResult> {
  const maxItems = options.maxItems || FEED_MAX_ITEMS;
  const episodes = show.episodes
    .filter(ep => ep.status === 'PUBLISHED' && new Date(ep.publishAt) <= new Date())
    .sort((a, b) => new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime())
    .slice(0, maxItems);

  const lastBuildDate = episodes.length > 0
    ? new Date(Math.max(...episodes.map(ep => new Date(ep.updatedAt).getTime())))
    : new Date();

  const feed = create({ version: '1.0', encoding: 'UTF-8' })
    .ele('rss', {
      version: '2.0',
      'xmlns:itunes': 'http://www.itunes.com/dtds/podcast-1.0.dtd',
      'xmlns:content': 'http://purl.org/rss/1.0/modules/content/',
      'xmlns:atom': 'http://www.w3.org/2005/Atom',
      'xmlns:podcast': 'https://podcastindex.org/namespace/1.0',
      'xmlns:googleplay': 'http://www.google.com/schemas/play-podcasts/1.0'
    })
    .ele('channel');

  feed.ele('title').txt(options.customTitle || show.title).up();
  feed.ele('link').txt(getShowUrl(show)).up();
  feed.ele('description').txt(show.description).up();
  feed.ele('language').txt(show.language).up();
  feed.ele('copyright').txt(show.copyright || `© ${new Date().getFullYear()} ${show.authorName}`).up();
  feed.ele('managingEditor').txt(`${show.authorEmail} (${show.authorName})`).up();
  feed.ele('webMaster').txt(`${show.authorEmail} (${show.authorName})`).up();
  feed.ele('pubDate').txt(formatRFC822(lastBuildDate)).up();
  feed.ele('lastBuildDate').txt(formatRFC822(lastBuildDate)).up();
  feed.ele('category').txt(show.category).up();
  if (show.subcategory) {
    feed.ele('category').txt(show.subcategory).up();
  }
  feed.ele('generator').txt('Podcast Hosting Platform').up();
  feed.ele('docs').txt('https://www.rssboard.org/rss-specification').up();
  feed.ele('ttl').txt('60').up();

  feed.ele('atom:link', {
    rel: 'self',
    type: 'application/rss+xml',
    href: getFeedUrl(show, FeedFormat.RSS)
  }).up();

  if (show.websiteUrl) {
    feed.ele('atom:link', {
      rel: 'alternate',
      type: 'text/html',
      href: show.websiteUrl
    }).up();
  }

  const image = getImageUrl(show);
  if (image) {
    feed.ele('itunes:image', { href: image }).up();
    feed.ele('image')
      .ele('url').txt(image).up()
      .ele('title').txt(show.title).up()
      .ele('link').txt(getShowUrl(show)).up()
      .up();
  }

  feed.ele('itunes:author').txt(show.authorName).up();
  feed.ele('itunes:summary').txt(show.description).up();
  feed.ele('itunes:explicit').txt(show.explicit ? 'yes' : 'no').up();
  feed.ele('itunes:complete').txt(show.complete ? 'yes' : 'no').up();
  feed.ele('itunes:type').txt('episodic').up();
  feed.ele('itunes:category', { text: show.category })
    .ele('itunes:category', show.subcategory ? { text: show.subcategory } : undefined).up()
    .up();

  feed.ele('itunes:owner')
    .ele('itunes:name').txt(show.authorName).up()
    .ele('itunes:email').txt(show.authorEmail).up()
    .up();

  feed.ele('googleplay:author').txt(show.authorName).up();
  feed.ele('googleplay:description').txt(show.description).up();
  feed.ele('googleplay:explicit').txt(show.explicit ? 'yes' : 'no').up();
  feed.ele('googleplay:category', { text: show.category }).up();

  feed.ele('podcast:funding', { url: show.websiteUrl || getShowUrl(show) })
    .txt('Support this podcast').up();

  for (const episode of episodes) {
    const item = feed.ele('item');

    item.ele('guid', { isPermaLink: 'false' }).txt(episode.id).up();
    item.ele('title').txt(episode.title).up();
    item.ele('link').txt(getEpisodeUrl(show, episode)).up();
    item.ele('pubDate').txt(formatRFC822(new Date(episode.publishAt))).up();
    item.ele('description').txt(episode.description).up();

    if (options.includeShownotes && episode.shownotes) {
      item.ele('content:encoded')
        .dat(`<![CDATA[${episode.shownotes.replace(/\n/g, '<br/>\n')}]]>`).up();
    }

    const enclosureUrl = getEnclosureUrl(episode);
    item.ele('enclosure', {
      url: enclosureUrl,
      length: episode.media?.processedSize || episode.media?.originalSize || 0,
      type: `audio/${episode.media?.processedFormat || episode.media?.originalFormat || 'mpeg'}`
    }).up();

    item.ele('itunes:duration').txt(formatDuration(episode.duration)).up();
    item.ele('itunes:author').txt(show.authorName).up();
    item.ele('itunes:explicit').txt(episode.explicit ? 'yes' : 'no').up();
    item.ele('itunes:episodeType').txt(episode.episodeType || 'full').up();

    if (episode.episodeNumber) {
      item.ele('itunes:episode').txt(episode.episodeNumber.toString()).up();
    }
    if (episode.seasonNumber) {
      item.ele('itunes:season').txt(episode.seasonNumber.toString()).up();
    }

    const epImage = getImageUrl(episode);
    if (epImage) {
      item.ele('itunes:image', { href: epImage }).up();
    }

    if (options.includeChapters && episode.chapters && episode.chapters.length > 0) {
      item.ele('podcast:chapters', {
        url: `${getEpisodeUrl(show, episode)}/chapters.json`,
        type: 'application/json'
      }).up();
      item.ele('podcast:transcript', {
        url: `${getEpisodeUrl(show, episode)}/chapters.txt`,
        type: 'text/plain'
      }).up();
    }

    for (const placement of (episode as any).sponsorPlacements || []) {
      item.ele('podcast:valueRecipient', {
        name: placement.sponsor?.name,
        type: 'sponsor',
        address: placement.sponsor?.affiliateCode || placement.sponsorId
      }).up();
    }

    item.up();
  }

  const content = feed.end({ prettyPrint: true });
  const etag = generateETag(content);

  return {
    content,
    contentType: 'application/rss+xml; charset=utf-8',
    etag,
    lastModified: formatRFC822(lastBuildDate)
  };
}

export async function generateAtomFeed(
  show: Show & { episodes: (Episode & { chapters?: Chapter[]; media?: any })[] },
  options: FeedGenerationOptions
): Promise<FeedResult> {
  const maxItems = options.maxItems || FEED_MAX_ITEMS;
  const episodes = show.episodes
    .filter(ep => ep.status === 'PUBLISHED' && new Date(ep.publishAt) <= new Date())
    .sort((a, b) => new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime())
    .slice(0, maxItems);

  const updated = episodes.length > 0
    ? new Date(Math.max(...episodes.map(ep => new Date(ep.updatedAt).getTime())))
    : new Date();

  const feed = create({ version: '1.0', encoding: 'UTF-8' })
    .ele('feed', { xmlns: 'http://www.w3.org/2005/Atom' });

  feed.ele('id').txt(`urn:podcast:${show.id}`).up();
  feed.ele('title').txt(options.customTitle || show.title).up();
  feed.ele('subtitle').txt(show.description).up();
  feed.ele('updated').txt(formatRFC3339(updated)).up();

  feed.ele('link', { rel: 'self', href: getFeedUrl(show, FeedFormat.ATOM) }).up();
  feed.ele('link', { rel: 'alternate', type: 'text/html', href: getShowUrl(show) }).up();
  if (show.websiteUrl) {
    feed.ele('link', { rel: 'related', href: show.websiteUrl }).up();
  }

  feed.ele('author')
    .ele('name').txt(show.authorName).up()
    .ele('email').txt(show.authorEmail).up()
    .up();

  feed.ele('contributor')
    .ele('name').txt(show.authorName).up()
    .up();

  const image = getImageUrl(show);
  if (image) {
    feed.ele('logo').txt(image).up();
    feed.ele('icon').txt(image).up();
  }

  feed.ele('rights').txt(show.copyright || `© ${new Date().getFullYear()} ${show.authorName}`).up();
  feed.ele('category', { term: show.category }).up();
  if (show.subcategory) {
    feed.ele('category', { term: show.subcategory }).up();
  }
  feed.ele('generator', { uri: 'https://github.com/podcast-hosting' }).txt('Podcast Hosting Platform').up();

  for (const episode of episodes) {
    const entry = feed.ele('entry');

    entry.ele('id').txt(`urn:episode:${episode.id}`).up();
    entry.ele('title').txt(episode.title).up();
    entry.ele('updated').txt(formatRFC3339(new Date(episode.updatedAt))).up();
    entry.ele('published').txt(formatRFC3339(new Date(episode.publishAt))).up();
    entry.ele('link', { rel: 'alternate', href: getEpisodeUrl(show, episode) }).up();

    const enclosureUrl = getEnclosureUrl(episode);
    entry.ele('link', {
      rel: 'enclosure',
      href: enclosureUrl,
      type: `audio/${episode.media?.processedFormat || episode.media?.originalFormat || 'mpeg'}`,
      length: episode.media?.processedSize || episode.media?.originalSize || 0
    }).up();

    entry.ele('summary', { type: 'text' }).txt(episode.description).up();

    if (options.includeShownotes && episode.shownotes) {
      entry.ele('content', { type: 'html' })
        .txt(episode.shownotes.replace(/\n/g, '<br/>\n')).up();
    }

    entry.ele('author')
      .ele('name').txt(show.authorName).up()
      .ele('email').txt(show.authorEmail).up()
      .up();

    entry.ele('category', { term: show.category }).up();

    if (options.includeChapters && episode.chapters && episode.chapters.length > 0) {
      entry.ele('category', { term: 'chapters', label: `Chapters (${episode.chapters.length})` }).up();
    }

    entry.up();
  }

  const content = feed.end({ prettyPrint: true });
  const etag = generateETag(content);

  return {
    content,
    contentType: 'application/atom+xml; charset=utf-8',
    etag,
    lastModified: formatRFC822(updated)
  };
}

export async function generateJSONFeed(
  show: Show & { episodes: (Episode & { chapters?: Chapter[]; media?: any })[] },
  options: FeedGenerationOptions
): Promise<FeedResult> {
  const maxItems = options.maxItems || FEED_MAX_ITEMS;
  const episodes = show.episodes
    .filter(ep => ep.status === 'PUBLISHED' && new Date(ep.publishAt) <= new Date())
    .sort((a, b) => new Date(b.publishAt).getTime() - new Date(a.publishAt).getTime())
    .slice(0, maxItems);

  const feed: Record<string, unknown> = {
    version: 'https://jsonfeed.org/version/1.1',
    title: options.customTitle || show.title,
    home_page_url: getShowUrl(show),
    feed_url: getFeedUrl(show, FeedFormat.JSON),
    description: show.description,
    language: show.language,
    authors: [
      {
        name: show.authorName,
        email: show.authorEmail,
        url: show.websiteUrl
      }
    ],
    next_url: null,
    icon: getImageUrl(show),
    favicon: getImageUrl(show),
    expired: show.complete,
    items: episodes.map(episode => {
      const item: Record<string, unknown> = {
        id: episode.id,
        url: getEpisodeUrl(show, episode),
        title: episode.title,
        content_text: episode.description,
        summary: episode.description,
        date_published: formatRFC3339(new Date(episode.publishAt)),
        date_modified: formatRFC3339(new Date(episode.updatedAt)),
        tags: [show.category],
        attachments: [
          {
            url: getEnclosureUrl(episode),
            mime_type: `audio/${episode.media?.processedFormat || episode.media?.originalFormat || 'mpeg'}`,
            size_in_bytes: episode.media?.processedSize || episode.media?.originalSize || 0,
            duration_in_seconds: episode.duration
          }
        ],
        _podcast: {
          episodeType: episode.episodeType || 'full',
          episodeNumber: episode.episodeNumber,
          seasonNumber: episode.seasonNumber,
          explicit: episode.explicit,
          duration: episode.duration
        }
      };

      if (options.includeShownotes && episode.shownotes) {
        item.content_html = `<p>${episode.shownotes.replace(/\n/g, '<br/>\n')}</p>`;
      }

      if (options.includeChapters && episode.chapters && episode.chapters.length > 0) {
        (item._podcast as any).chapters = formatChaptersToJSON(episode.chapters);
      }

      const epImage = getImageUrl(episode);
      if (epImage) {
        item.image = epImage;
      }

      return item;
    })
  };

  const content = JSON.stringify(feed, null, 2);
  const etag = generateETag(content);
  const lastModified = episodes.length > 0
    ? formatRFC822(new Date(Math.max(...episodes.map(ep => new Date(ep.updatedAt).getTime()))))
    : formatRFC822(new Date());

  return {
    content,
    contentType: 'application/feed+json; charset=utf-8',
    etag,
    lastModified
  };
}

export async function generateFeed(
  show: Show & { episodes: (Episode & { chapters?: Chapter[]; media?: any })[] },
  options: FeedGenerationOptions
): Promise<FeedResult> {
  switch (options.format) {
    case FeedFormat.RSS:
      return generateRSSFeed(show, options);
    case FeedFormat.ATOM:
      return generateAtomFeed(show, options);
    case FeedFormat.JSON:
      return generateJSONFeed(show, options);
    default:
      return generateRSSFeed(show, options);
  }
}
