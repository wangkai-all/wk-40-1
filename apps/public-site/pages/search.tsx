import { useState } from 'react';
import { useQuery } from 'react-query';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { apiClient } from '../lib/api';
import { formatDate, formatDuration } from '../lib/utils';
import { usePlayerStore } from '../store/auth';

export default function Search() {
  const router = useRouter();
  const [query, setQuery] = useState((router.query.q as string) || '');
  const [type, setType] = useState<'all' | 'shows' | 'episodes'>('all');
  const { play } = usePlayerStore();

  const { data, isLoading, refetch } = useQuery(
    ['search', query, type],
    () => {
      if (!query || query.length < 2) return null;
      return apiClient
        .get<any>(`/search?q=${encodeURIComponent(query)}${type !== 'all' ? `&type=${type}` : ''}`)
        .then(res => res.data.results);
    },
    { enabled: query.length >= 2 }
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.length >= 2) {
      router.push(`/search?q=${encodeURIComponent(query)}`);
      refetch();
    }
  };

  return (
    <>
      <Head>
        <title>{query ? `${query} - 搜索结果` : '搜索'} - PodcastHub</title>
      </Head>

      <div className="max-w-4xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold text-gray-900 mb-8 text-center">搜索播客</h1>

        <form onSubmit={handleSearch} className="mb-8">
          <div className="flex gap-4">
            <div className="flex-1 relative">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索节目名称、单集标题或描述..."
                className="w-full px-6 py-4 text-lg border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
              <svg
                className="absolute right-4 top-1/2 transform -translate-y-1/2 w-6 h-6 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
          </div>

          <div className="flex gap-2 mt-4">
            {(['all', 'shows', 'episodes'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  type === t
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {t === 'all' ? '全部' : t === 'shows' ? '节目' : '单集'}
              </button>
            ))}
          </div>
        </form>

        {query.length < 2 ? (
          <div className="text-center py-12 text-gray-500">
            <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <p>输入至少2个字符开始搜索</p>
          </div>
        ) : isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="h-16 bg-gray-200 rounded-xl" />
              </div>
            ))}
          </div>
        ) : data ? (
          <div className="space-y-8">
            {data.shows && data.shows.length > 0 && (
              <section>
                <h2 className="text-xl font-bold text-gray-900 mb-4">
                  节目 ({data.shows.length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.shows.slice(0, 4).map((show: any) => (
                    <Link
                      key={show.id}
                      href={`/shows/${show.slug}`}
                      className="flex items-center gap-4 p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
                    >
                      <div className="w-16 h-16 bg-gradient-to-br from-blue-400 to-purple-500 rounded-lg overflow-hidden flex-shrink-0">
                        {show.coverImageUrl ? (
                          <img src={show.coverImageUrl} alt={show.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-2xl">🎙️</div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-medium text-gray-900 truncate">{show.title}</h3>
                        <p className="text-sm text-gray-500 truncate">{show.authorName}</p>
                        <p className="text-xs text-gray-500">{show._count?.episodes || 0} 集</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {data.episodes && data.episodes.length > 0 && (
              <section>
                <h2 className="text-xl font-bold text-gray-900 mb-4">
                  单集 ({data.episodes.length})
                </h2>
                <div className="space-y-3">
                  {data.episodes.slice(0, 10).map((episode: any) => (
                    <div
                      key={episode.id}
                      className="flex items-start gap-4 p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
                    >
                      <button
                        onClick={() => play(episode, episode.show)}
                        className="flex-shrink-0 w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center hover:bg-blue-700 transition-colors"
                      >
                        <svg className="w-4 h-4 text-white ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <Link
                            href={`/shows/${episode.show.slug}/episodes/${episode.slug}`}
                            className="font-medium text-gray-900 hover:text-blue-600 transition-colors truncate"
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
                        <p className="text-sm text-gray-600 mt-1 line-clamp-1">{episode.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(!data.shows || data.shows.length === 0) && (!data.episodes || data.episodes.length === 0) && (
              <div className="text-center py-12 text-gray-500">
                <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p>没有找到与 "{query}" 相关的内容</p>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </>
  );
}
