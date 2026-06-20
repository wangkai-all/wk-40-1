import { useQuery } from 'react-query';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { apiClient } from '../../lib/api';
import { formatDate, formatDuration } from '../../lib/utils';
import { usePlayerStore, useAuthStore } from '../../store/auth';
import { useState } from 'react';

export default function ShowDetail() {
  const router = useRouter();
  const { slug } = router.query;
  const { play } = usePlayerStore();
  const { isAuthenticated } = useAuthStore();
  const [isSubscribing, setIsSubscribing] = useState(false);

  const { data, isLoading } = useQuery(
    ['show', slug],
    () => apiClient.get<any>(`/shows/${slug}`).then(res => res.data.show),
    { enabled: !!slug }
  );

  const handleSubscribe = async () => {
    if (!isAuthenticated || !data) return;
    setIsSubscribing(true);
    try {
      await apiClient.post(`/subscriptions/${data.id}`);
      router.reload();
    } finally {
      setIsSubscribing(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="animate-pulse">
          <div className="flex gap-8 mb-8">
            <div className="w-48 h-48 bg-gray-200 rounded-xl" />
            <div className="flex-1">
              <div className="h-8 bg-gray-200 rounded w-1/2 mb-4" />
              <div className="h-4 bg-gray-200 rounded w-1/4 mb-4" />
              <div className="h-24 bg-gray-200 rounded mb-4" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 text-center">
        <p className="text-gray-500">节目不存在</p>
      </div>
    );
  }

  const show = data;
  const episodes = show.episodes || [];
  const sponsors = show.sponsors || [];

  return (
    <>
      <Head>
        <title>{show.title} - PodcastHub</title>
        <meta name="description" content={show.description} />
      </Head>

      <div className="max-w-6xl mx-auto px-4 py-12">
        <nav className="text-sm mb-6">
          <Link href="/shows" className="text-gray-500 hover:text-gray-700">节目</Link>
          <span className="mx-2 text-gray-400">/</span>
          <span className="text-gray-900">{show.title}</span>
        </nav>

        <header className="bg-gradient-to-r from-blue-600 to-purple-700 rounded-2xl p-8 text-white mb-8">
          <div className="flex flex-col md:flex-row gap-8">
            <div className="w-48 h-48 bg-white/20 rounded-xl flex-shrink-0 overflow-hidden mx-auto md:mx-0">
              {show.coverImageUrl ? (
                <img
                  src={show.coverImageUrl}
                  alt={show.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-7xl">
                  🎙️
                </div>
              )}
            </div>
            <div className="flex-1 text-center md:text-left">
              <h1 className="text-3xl font-bold mb-2">{show.title}</h1>
              <p className="text-blue-100 mb-2">{show.authorName}</p>
              <div className="flex flex-wrap justify-center md:justify-start gap-2 mb-4">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/20">
                  {show.category}
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/20">
                  {show.language}
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/20">
                  {show._count?.episodes || 0} 集
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/20">
                  {show._count?.subscriptions || 0} 订阅
                </span>
              </div>
              <p className="text-blue-50 mb-6 max-w-2xl">{show.description}</p>
              <div className="flex flex-wrap justify-center md:justify-start gap-3">
                <button
                  onClick={handleSubscribe}
                  disabled={isSubscribing}
                  className="inline-flex items-center px-6 py-2.5 bg-white text-blue-600 font-medium rounded-lg hover:bg-blue-50 transition-colors disabled:opacity-50"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  订阅节目
                </button>
                <a
                  href={`${process.env.NEXT_PUBLIC_FEED_URL}/feeds/${show.slug}/rss`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center px-6 py-2.5 border border-white/30 text-white font-medium rounded-lg hover:bg-white/10 transition-colors"
                >
                  <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6.18 15.64a2.18 2.18 0 0 1 2.18 2.18C8.36 19 7.38 20 6.18 20C5 20 4 19 4 17.82a2.18 2.18 0 0 1 2.18-2.18M4 4.44A15.56 15.56 0 0 1 19.56 20h-2.83A12.73 12.73 0 0 0 4 7.27V4.44m0 5.66a9.9 9.9 0 0 1 9.9 9.9h-2.83A7.07 7.07 0 0 0 4 12.93V10.1z" />
                  </svg>
                  RSS
                </a>
                {show.websiteUrl && (
                  <a
                    href={show.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center px-6 py-2.5 border border-white/30 text-white font-medium rounded-lg hover:bg-white/10 transition-colors"
                  >
                    官方网站
                  </a>
                )}
              </div>
            </div>
          </div>
        </header>

        {sponsors.length > 0 && (
          <section className="mb-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4">节目赞助商</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {sponsors.map((sponsor: any) => (
                <a
                  key={sponsor.id}
                  href={sponsor.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-center gap-3">
                    {sponsor.logoUrl && (
                      <img
                        src={sponsor.logoUrl}
                        alt={sponsor.name}
                        className="w-12 h-12 rounded-lg object-cover"
                      />
                    )}
                    <div>
                      <h3 className="font-medium text-gray-900">{sponsor.name}</h3>
                      {sponsor.description && (
                        <p className="text-xs text-gray-500 line-clamp-1">{sponsor.description}</p>
                      )}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="text-xl font-bold text-gray-900 mb-4">节目单集</h2>
          <div className="space-y-3">
            {episodes.map((episode: any) => (
              <div
                key={episode.id}
                className="bg-white border border-gray-200 rounded-xl p-5 hover:shadow-sm transition-shadow"
              >
                <div className="flex items-start gap-4">
                  <button
                    onClick={() => play(episode, show)}
                    className="flex-shrink-0 w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center hover:bg-blue-700 transition-colors"
                  >
                    <svg className="w-5 h-5 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <Link
                          href={`/shows/${show.slug}/episodes/${episode.slug}`}
                          className="text-lg font-medium text-gray-900 hover:text-blue-600 transition-colors"
                        >
                          {episode.title}
                        </Link>
                        <div className="flex items-center gap-2 mt-1 text-sm text-gray-500">
                          <span>{formatDate(episode.publishAt)}</span>
                          <span>·</span>
                          <span>{formatDuration(episode.duration)}</span>
                          {episode._count?.comments > 0 && (
                            <>
                              <span>·</span>
                              <span>{episode._count.comments} 评论</span>
                            </>
                          )}
                        </div>
                      </div>
                      <a
                        href={`${process.env.NEXT_PUBLIC_MEDIA_URL}/api/v1/media/download/${episode.id}`}
                        className="flex-shrink-0 p-2 text-gray-400 hover:text-gray-600"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                      </a>
                    </div>
                    <p className="text-gray-600 mt-2 line-clamp-2">{episode.description}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
