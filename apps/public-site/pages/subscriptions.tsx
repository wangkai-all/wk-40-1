import { useQuery } from 'react-query';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { apiClient } from '../lib/api';
import { formatDate, formatDuration } from '../lib/utils';
import { useAuthStore } from '../store/auth';
import { useEffect } from 'react';

export default function Subscriptions() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/login');
    }
  }, [isAuthenticated, router]);

  const { data, isLoading } = useQuery(
    'subscriptions',
    () => apiClient.get<any>('/subscriptions/mine').then(res => res.data.subscriptions),
    { enabled: isAuthenticated }
  );

  if (!isAuthenticated) {
    return null;
  }

  return (
    <>
      <Head>
        <title>我的订阅 - PodcastHub</title>
      </Head>

      <div className="max-w-4xl mx-auto px-4 py-12">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">我的订阅</h1>

        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="flex gap-4">
                  <div className="w-24 h-24 bg-gray-200 rounded-xl" />
                  <div className="flex-1">
                    <div className="h-6 bg-gray-200 rounded w-1/2 mb-2" />
                    <div className="h-4 bg-gray-200 rounded w-1/4 mb-4" />
                    <div className="h-4 bg-gray-200 rounded w-3/4" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : data && data.length > 0 ? (
          <div className="space-y-4">
            {data.map((sub: any) => (
              <Link
                key={sub.id}
                href={`/shows/${sub.show.slug}`}
                className="flex gap-4 p-5 bg-white border border-gray-200 rounded-xl hover:shadow-md transition-shadow"
              >
                <div className="w-24 h-24 bg-gradient-to-br from-blue-400 to-purple-500 rounded-xl overflow-hidden flex-shrink-0">
                  {sub.show.coverImageUrl ? (
                    <img
                      src={sub.show.coverImageUrl}
                      alt={sub.show.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl">
                      🎙️
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-lg font-semibold text-gray-900 truncate">
                    {sub.show.title}
                  </h3>
                  <p className="text-sm text-gray-500 mb-2">{sub.show.authorName}</p>
                  <p className="text-sm text-gray-600 line-clamp-2">{sub.show.description}</p>
                  <div className="flex items-center gap-4 mt-3 text-xs text-gray-500">
                    <span>{sub.show._count?.episodes || 0} 集</span>
                    <span>订阅于 {formatDate(sub.createdAt)}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="text-center py-16 bg-gray-50 rounded-2xl">
            <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
            <h3 className="text-lg font-medium text-gray-900 mb-2">还没有订阅</h3>
            <p className="text-gray-500 mb-6">探索优质节目，订阅您喜欢的播客</p>
            <Link
              href="/shows"
              className="inline-flex items-center px-6 py-2.5 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors"
            >
              浏览节目
            </Link>
          </div>
        )}
      </div>
    </>
  );
}
