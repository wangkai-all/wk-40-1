import { useQuery } from 'react-query';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { apiClient } from '../lib/api';
import { formatDate, formatDuration } from '../lib/utils';
import { usePlayerStore } from '../store/auth';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

export default function EpisodeDetail() {
  const router = useRouter();
  const { showSlug, episodeSlug } = router.query;
  const { play } = usePlayerStore();

  const { data, isLoading } = useQuery(
    ['episode', showSlug, episodeSlug],
    () => apiClient.get<any>(`/episodes/${showSlug}/${episodeSlug}`).then(res => res.data.episode),
    { enabled: !!showSlug && !!episodeSlug }
  );

  const { data: comments } = useQuery(
    ['comments', data?.id],
    () => apiClient.get<any>(`/comments/episode/${data.id}`).then(res => res.data),
    { enabled: !!data?.id }
  );

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-3/4 mb-4" />
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-8" />
          <div className="h-64 bg-gray-200 rounded-xl mb-8" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12 text-center">
        <p className="text-gray-500">节目不存在</p>
      </div>
    );
  }

  const episode = data;
  const show = episode.show;

  return (
    <>
      <Head>
        <title>{episode.title} - {show.title}</title>
        <meta name="description" content={episode.description} />
      </Head>

      <div className="max-w-4xl mx-auto px-4 py-12">
        <nav className="text-sm mb-6">
          <Link href="/shows" className="text-gray-500 hover:text-gray-700">节目</Link>
          <span className="mx-2 text-gray-400">/</span>
          <Link href={`/shows/${show.slug}`} className="text-gray-500 hover:text-gray-700">{show.title}</Link>
          <span className="mx-2 text-gray-400">/</span>
          <span className="text-gray-900">{episode.title}</span>
        </nav>

        <article>
          <header className="mb-8">
            <div className="flex items-start gap-6 mb-6">
              <div className="w-32 h-32 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex-shrink-0 overflow-hidden">
                {episode.coverImageUrl || show.coverImageUrl ? (
                  <img
                    src={episode.coverImageUrl || show.coverImageUrl}
                    alt={episode.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-5xl">
                    🎧
                  </div>
                )}
              </div>
              <div className="flex-1">
                <h1 className="text-3xl font-bold text-gray-900 mb-2">{episode.title}</h1>
                <p className="text-gray-600 mb-4">
                  <Link href={`/shows/${show.slug}`} className="hover:text-blue-600">
                    {show.title}
                  </Link>
                  <span className="mx-2">·</span>
                  {formatDate(episode.publishAt)}
                  <span className="mx-2">·</span>
                  {formatDuration(episode.duration)}
                </p>
                {episode.episodeNumber && (
                  <div className="flex items-center gap-2 mb-4">
                    {episode.seasonNumber && (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                        第 {episode.seasonNumber} 季
                      </span>
                    )}
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                      第 {episode.episodeNumber} 集
                    </span>
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                      {episode.episodeType === 'full' ? '正片' : episode.episodeType === 'trailer' ? '预告' : '花絮'}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => play(episode, show)}
                    className="inline-flex items-center px-6 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                    立即播放
                  </button>
                  <a
                    href={`${process.env.NEXT_PUBLIC_MEDIA_URL}/api/v1/media/download/${episode.id}`}
                    className="inline-flex items-center px-6 py-2.5 border border-gray-300 text-gray-700 font-medium rounded-lg hover:bg-gray-50 transition-colors"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    下载
                  </a>
                </div>
              </div>
            </div>

            <div className="bg-gray-50 rounded-xl p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-3">节目介绍</h2>
              <p className="text-gray-700 leading-relaxed">{episode.description}</p>
            </div>
          </header>

          {episode.chapters && episode.chapters.length > 0 && (
            <section className="mb-8">
              <h2 className="text-xl font-bold text-gray-900 mb-4">章节</h2>
              <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
                {episode.chapters.map((chapter: any, index: number) => (
                  <div
                    key={chapter.id}
                    className="flex items-start p-4 hover:bg-gray-50 border-b border-gray-100 last:border-0 cursor-pointer"
                    onClick={() => play(episode, show)}
                  >
                    <div className="w-20 text-sm font-mono text-gray-500 flex-shrink-0">
                      {formatDuration(chapter.startTime)}
                    </div>
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900">{chapter.title}</h3>
                      {chapter.description && (
                        <p className="text-sm text-gray-600 mt-1">{chapter.description}</p>
                      )}
                      {chapter.url && (
                        <a
                          href={chapter.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-blue-600 hover:underline mt-1 inline-block"
                          onClick={(e) => e.stopPropagation()}
                        >
                          相关链接 →
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {episode.sponsorPlacements && episode.sponsorPlacements.length > 0 && (
            <section className="mb-8">
              <h2 className="text-xl font-bold text-gray-900 mb-4">本期赞助</h2>
              <div className="space-y-4">
                {episode.sponsorPlacements.map((placement: any) => (
                  <div
                    key={placement.id}
                    className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-5"
                  >
                    <div className="flex items-start gap-4">
                      {placement.sponsor?.logoUrl && (
                        <img
                          src={placement.sponsor.logoUrl}
                          alt={placement.sponsor.name}
                          className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                        />
                      )}
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-medium text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                            赞助
                          </span>
                          {placement.position && (
                            <span className="text-xs text-gray-500">
                              {placement.position === 'pre-roll' ? '开头' : placement.position === 'mid-roll' ? '中间' : '结尾'}
                            </span>
                          )}
                        </div>
                        <h3 className="font-semibold text-gray-900">{placement.sponsor?.name}</h3>
                        {placement.customText && (
                          <p className="text-sm text-gray-700 mt-2">{placement.customText}</p>
                        )}
                        {placement.linkText && placement.sponsor?.websiteUrl && (
                          <a
                            href={placement.sponsor.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center mt-3 text-sm font-medium text-blue-600 hover:text-blue-700"
                          >
                            {placement.linkText}
                            <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                            </svg>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {episode.shownotes && (
            <section className="mb-8">
              <h2 className="text-xl font-bold text-gray-900 mb-4">Shownotes</h2>
              <div className="bg-white border border-gray-200 rounded-xl p-6">
                <ReactMarkdown remarkPlugins={[remarkGfm]} className="markdown">
                  {episode.shownotes}
                </ReactMarkdown>
              </div>
            </section>
          )}

          <section className="mb-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4">
              评论 ({comments?.pagination?.total || 0})
            </h2>
            <div className="space-y-4">
              {comments?.data?.map((comment: any) => (
                <div key={comment.id} className="bg-white border border-gray-200 rounded-xl p-5">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-white text-sm font-medium">
                        {comment.user?.displayName?.[0] || comment.user?.username?.[0] || 'U'}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-gray-900">
                          {comment.user?.displayName || comment.user?.username}
                        </span>
                        <span className="text-xs text-gray-500">{formatDate(comment.createdAt)}</span>
                      </div>
                      <p className="text-gray-700 mt-1">{comment.content}</p>
                      {comment.replies && comment.replies.length > 0 && (
                        <div className="mt-4 ml-4 space-y-4 pl-4 border-l-2 border-gray-200">
                          {comment.replies.map((reply: any) => (
                            <div key={reply.id} className="flex items-start gap-3">
                              <div className="w-8 h-8 bg-gray-400 rounded-full flex items-center justify-center flex-shrink-0">
                                <span className="text-white text-xs font-medium">
                                  {reply.user?.displayName?.[0] || reply.user?.username?.[0] || 'U'}
                                </span>
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center justify-between">
                                  <span className="font-medium text-gray-900 text-sm">
                                    {reply.user?.displayName || reply.user?.username}
                                  </span>
                                  <span className="text-xs text-gray-500">{formatDate(reply.createdAt)}</span>
                                </div>
                                <p className="text-gray-700 text-sm mt-1">{reply.content}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </article>
      </div>
    </>
  );
}
