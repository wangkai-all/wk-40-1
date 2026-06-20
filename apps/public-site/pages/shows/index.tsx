import { useQuery } from 'react-query';
import Link from 'next/link';
import Head from 'next/head';
import { apiClient } from '../lib/api';
import { useState } from 'react';

export default function Shows() {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<string | null>(null);

  const { data: categories } = useQuery('categories', () =>
    apiClient.get<string[]>('/categories').then(res => res.data.data)
  );

  const { data, isLoading } = useQuery(
    ['shows', page, category],
    () =>
      apiClient
        .get<any>(`/shows?page=${page}&limit=12${category ? `&category=${encodeURIComponent(category)}` : ''}`)
        .then(res => res.data),
    { keepPreviousData: true }
  );

  const shows = data?.data || [];
  const pagination = data?.pagination;

  return (
    <>
      <Head>
        <title>节目列表 - PodcastHub</title>
      </Head>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">全部节目</h1>
            <p className="mt-2 text-gray-600">发现优质的播客内容</p>
          </div>
        </div>

        {categories && (
          <div className="flex flex-wrap gap-2 mb-8">
            <button
              onClick={() => { setCategory(null); setPage(1); }}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                !category
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              全部
            </button>
            {categories.map((cat: string) => (
              <button
                key={cat}
                onClick={() => { setCategory(cat); setPage(1); }}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                  category === cat
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-square bg-gray-200 rounded-xl mb-4" />
                <div className="h-5 bg-gray-200 rounded w-3/4 mb-2" />
                <div className="h-4 bg-gray-200 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {shows.map((show: any) => (
              <Link
                key={show.id}
                href={`/shows/${show.slug}`}
                className="group"
              >
                <div className="aspect-square bg-gradient-to-br from-blue-400 to-purple-500 rounded-xl overflow-hidden mb-3 group-hover:shadow-lg transition-shadow">
                  {show.coverImageUrl ? (
                    <img
                      src={show.coverImageUrl}
                      alt={show.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-6xl">
                      🎙️
                    </div>
                  )}
                </div>
                <h3 className="font-semibold text-gray-900 group-hover:text-blue-600 transition-colors truncate">
                  {show.title}
                </h3>
                <p className="text-sm text-gray-500 truncate">{show.authorName}</p>
                <div className="flex items-center mt-2">
                  <span className="text-xs text-gray-500">
                    {show._count?.episodes || 0} 集
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}

        {pagination && pagination.totalPages > 1 && (
          <div className="flex justify-center items-center gap-2 mt-12">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              上一页
            </button>
            <span className="px-4 py-2 text-sm text-gray-600">
              第 {page} 页，共 {pagination.totalPages} 页
            </span>
            <button
              onClick={() => setPage(p => Math.min(pagination.totalPages, p + 1))}
              disabled={page === pagination.totalPages}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              下一页
            </button>
          </div>
        )}
      </div>
    </>
  );
}
