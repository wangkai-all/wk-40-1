import { useQuery, useMutation, useQueryClient } from 'react-query';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useState } from 'react';
import { apiClient } from '../lib/api';
import { formatDate, formatDuration, getStatusBadge, getMediaStatusBadge } from '../lib/utils';

export default function Episodes() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('all');

  const { data: shows } = useQuery('my-shows', () =>
    apiClient.get<any>('/shows/mine').then(res => res.data.data)
  );

  const showId = shows?.[0]?.id;

  const { data, isLoading } = useQuery(
    ['episodes', showId, filter],
    () => {
      if (!showId) return null;
      let url = `/episodes/show/${showId}?limit=50`;
      if (filter !== 'all') {
        url += `&status=${filter.toUpperCase()}`;
      }
      return apiClient.get<any>(url).then(res => res.data);
    },
    { enabled: !!showId }
  );

  const deleteMutation = useMutation(
    (id: string) => apiClient.delete(`/episodes/${id}`),
    {
      onSuccess: () => queryClient.invalidateQueries('episodes')
    }
  );

  const publishMutation = useMutation(
    (id: string) => apiClient.post(`/episodes/${id}/publish`),
    {
      onSuccess: () => queryClient.invalidateQueries('episodes')
    }
  );

  const episodes = data?.data || [];

  return (
    <>
      <Head>
        <title>单集管理 - 创作者中心</title>
      </Head>

      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h1 className="text-2xl font-bold text-gray-900">单集管理</h1>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
              {['all', 'published', 'scheduled', 'draft'].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    filter === f
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {f === 'all' ? '全部' : f === 'published' ? '已发布' : f === 'scheduled' ? '已定时' : '草稿'}
                </button>
              ))}
            </div>
            <Link
              href="/episodes/new"
              className="btn-primary"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              新建单集
            </Link>
          </div>
        </div>

        {isLoading ? (
          <div className="card">
            <div className="divide-y divide-gray-200">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="px-6 py-4 animate-pulse">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="h-5 bg-gray-200 rounded w-1/3 mb-2" />
                      <div className="h-4 bg-gray-200 rounded w-1/4" />
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-6 bg-gray-200 rounded w-16" />
                      <div className="h-6 bg-gray-200 rounded w-20" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : episodes.length > 0 ? (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>单集</th>
                    <th>节目</th>
                    <th>时长</th>
                    <th>发布时间</th>
                    <th>状态</th>
                    <th>媒体状态</th>
                    <th className="text-right">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {episodes.map((episode: any) => {
                    const statusBadge = getStatusBadge(episode.status);
                    const mediaBadge = episode.media ? getMediaStatusBadge(episode.media.status) : null;
                    return (
                      <tr key={episode.id}>
                        <td>
                          <div>
                            <p className="font-medium text-gray-900">{episode.title}</p>
                            {episode.episodeNumber && (
                              <p className="text-xs text-gray-500">
                                S{episode.seasonNumber || 1} · E{episode.episodeNumber}
                              </p>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="text-sm text-gray-600">{shows?.find((s: any) => s.id === episode.showId)?.title}</span>
                        </td>
                        <td>
                          <span className="text-sm text-gray-600">{formatDuration(episode.duration)}</span>
                        </td>
                        <td>
                          <span className="text-sm text-gray-600">{formatDate(episode.publishAt)}</span>
                        </td>
                        <td>
                          <span className={`badge ${statusBadge.className}`}>{statusBadge.label}</span>
                        </td>
                        <td>
                          {mediaBadge ? (
                            <span className={`badge ${mediaBadge.className}`}>{mediaBadge.label}</span>
                          ) : (
                            <span className="badge badge-gray">未上传</span>
                          )}
                        </td>
                        <td className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/episodes/${episode.id}/edit`}
                              className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="编辑"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </Link>
                            {episode.status === 'DRAFT' && episode.media?.status === 'DISTRIBUTED' && (
                              <button
                                onClick={() => publishMutation.mutate(episode.id)}
                                className="p-2 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                                title="发布"
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                              </button>
                            )}
                            <button
                              onClick={() => {
                                if (confirm('确定删除此单集吗？')) {
                                  deleteMutation.mutate(episode.id);
                                }
                              }}
                              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="删除"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="card-body text-center py-16">
              <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 mb-2">还没有单集</h3>
              <p className="text-gray-500 mb-6">创建您的第一个播客单集</p>
              <Link href="/episodes/new" className="btn-primary">
                创建第一个单集
              </Link>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
