import { useQuery } from 'react-query';
import Link from 'next/link';
import Head from 'next/head';
import { apiClient } from '../lib/api';
import { formatDate, formatDuration } from '../lib/utils';
import { usePlayerStore } from '../store/auth';

interface Show {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImageUrl: string;
  authorName: string;
  category: string;
  _count: { episodes: number };
}

interface Episode {
  id: string;
  title: string;
  slug: string;
  description: string;
  publishAt: string;
  duration: number;
  show: { slug: string; title: string };
  media?: { processedUrl?: string; cdnUrl?: string };
}

export default function Home() {
  const { play } = usePlayerStore();

  const { data: shows } = useQuery('featured-shows', () =>
    apiClient.get<Show[]>('/shows?limit=6').then(res => res.data.data)
  );

  const { data: episodes } = useQuery('latest-episodes', () =>
    apiClient.get<Episode[]>('/shows').then(async (res) => {
      const allShows = res.data.data as Show[];
      const episodesPromises = allShows.slice(0, 3).map(show =>
        apiClient.get<Episode[]>(`/episodes/show/${show.id}?limit=2`)
      );
      const results = await Promise.all(episodesPromises);
      return results.flatMap(r => r.data.data as Episode[]).slice(0, 6);
    })
  );

  return (
    <>
      <Head>
        <title>PodcastHub - 发现精彩播客</title>
        <meta name="description" content="独立播客托管与 RSS 发布平台，发现和收听优质播客内容" />
      </Head>

      <section className="bg-gradient-to-br from-blue-600 via-purple-600 to-indigo-700 text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-5xl font-extrabold tracking-tight mb-6">
            发现精彩播客世界
          </h1>
          <p className="text-xl text-blue-100 max-w-3xl mx-auto mb-8">
            独立播客托管与 RSS 发布平台，为创作者提供完整的工具链，
            为听众带来优质的收听体验
          </p>
          <div className="flex justify-center space-x-4">
            <Link
              href="/explore"
              className="inline-flex items-center px-8 py-3 border border-transparent text-base font-medium rounded-md text-blue-600 bg-white hover:bg-blue-50 transition-colors"
            >
              开始探索
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center px-8 py-3 border-2 border-white text-base font-medium rounded-md text-white hover:bg-white hover:text-blue-600 transition-colors"
            >
              成为创作者
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-gray-900">精选节目</h2>
            <Link href="/shows" className="text-blue-600 hover:text-blue-700 font-medium">
              查看全部 →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {shows?.map((show) => (
              <Link
                key={show.id}
                href={`/shows/${show.slug}`}
                className="group bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-lg transition-shadow"
              >
                <div className="aspect-video bg-gradient-to-br from-blue-400 to-purple-500 relative">
                  {show.coverImageUrl ? (
                    <img
                      src={show.coverImageUrl}
                      alt={show.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="text-6xl">🎙️</span>
                    </div>
                  )}
                  <div className="absolute top-3 right-3">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/90 text-gray-700">
                      {show._count?.episodes || 0} 集
                    </span>
                  </div>
                </div>
                <div className="p-5">
                  <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 transition-colors mb-1">
                    {show.title}
                  </h3>
                  <p className="text-sm text-gray-500 mb-2">{show.authorName}</p>
                  <p className="text-sm text-gray-600 line-clamp-2">{show.description}</p>
                  <div className="mt-3 flex items-center">
                    <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-600">
                      {show.category}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-2xl font-bold text-gray-900">最新单集</h2>
            <Link href="/explore" className="text-blue-600 hover:text-blue-700 font-medium">
              浏览更多 →
            </Link>
          </div>
          <div className="space-y-4">
            {episodes?.map((episode) => (
              <div
                key={episode.id}
                className="bg-gray-50 rounded-xl p-5 hover:bg-gray-100 transition-colors"
              >
                <div className="flex items-start space-x-4">
                  <button
                    onClick={() => play(episode, episode.show)}
                    className="flex-shrink-0 w-12 h-12 bg-blue-600 rounded-full flex items-center justify-center hover:bg-blue-700 transition-colors group"
                  >
                    <svg className="w-5 h-5 text-white ml-0.5 group-hover:scale-110 transition-transform" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <Link
                        href={`/shows/${episode.show.slug}/episodes/${episode.slug}`}
                        className="text-lg font-medium text-gray-900 hover:text-blue-600 transition-colors"
                      >
                        {episode.title}
                      </Link>
                      <span className="text-sm text-gray-500 flex-shrink-0 ml-4">
                        {formatDuration(episode.duration)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-500 mt-1">
                      {episode.show.title} · {formatDate(episode.publishAt)}
                    </p>
                    <p className="text-sm text-gray-600 mt-2 line-clamp-2">
                      {episode.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 bg-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-gray-900 text-center mb-12">为什么选择我们</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">独立托管</h3>
              <p className="text-gray-600">
                完整掌控您的内容，支持自定义域名、主题和品牌展示
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-green-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">专业音质</h3>
              <p className="text-gray-600">
                自动响度归一化、多码率转码，确保最佳收听体验
              </p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-purple-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">数据分析</h3>
              <p className="text-gray-600">
                详细的订阅和下载统计，助您了解受众，优化内容
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
