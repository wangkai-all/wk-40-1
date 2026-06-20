import { useQuery, useMutation, useQueryClient } from 'react-query';
import Head from 'next/head';
import { useState } from 'react';
import { apiClient } from '../../lib/api';
import { formatDate } from '../../lib/utils';

export default function Comments() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('pending');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const { data, isLoading } = useQuery(
    ['comments', filter],
    () => apiClient.get<any>(`/comments/pending?limit=50`).then(res => res.data),
    { enabled: filter === 'pending' }
  );

  const approveMutation = useMutation(
    (id: string) => apiClient.post(`/comments/${id}/approve`),
    { onSuccess: () => queryClient.invalidateQueries('comments') }
  );

  const rejectMutation = useMutation(
    (id: string) => apiClient.post(`/comments/${id}/reject`),
    { onSuccess: () => queryClient.invalidateQueries('comments') }
  );

  const spamMutation = useMutation(
    (id: string) => apiClient.post(`/comments/${id}/spam`),
    { onSuccess: () => queryClient.invalidateQueries('comments') }
  );

  const bulkAction = useMutation(
    (action: string) => apiClient.post('/comments/bulk-action', { ids: selectedIds, action }),
    { onSuccess: () => {
      queryClient.invalidateQueries('comments');
      setSelectedIds([]);
    }}
  );

  const comments = data?.data || [];

  const toggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === comments.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(comments.map((c: any) => c.id));
    }
  };

  return (
    <>
      <Head>
        <title>评论审核 - 创作者中心</title>
      </Head>

      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <h1 className="text-2xl font-bold text-gray-900">评论审核</h1>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
              {[
                { key: 'pending', label: '待审核', count: comments.length },
                { key: 'approved', label: '已通过' },
                { key: 'rejected', label: '已拒绝' }
              ].map((f) => (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    filter === f.key
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {f.label}
                  {f.count !== undefined && (
                    <span className="ml-1 px-1.5 py-0.5 text-xs bg-amber-100 text-amber-700 rounded-full">
                      {f.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {selectedIds.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-500">已选 {selectedIds.length} 条</span>
                <button
                  onClick={() => bulkAction.mutate('approve')}
                  className="btn-primary text-sm py-1.5 px-3"
                >
                  批量通过
                </button>
                <button
                  onClick={() => bulkAction.mutate('reject')}
                  className="btn-secondary text-sm py-1.5 px-3"
                >
                  批量拒绝
                </button>
                <button
                  onClick={() => bulkAction.mutate('spam')}
                  className="btn-danger text-sm py-1.5 px-3"
                >
                  标记垃圾
                </button>
              </div>
            )}
          </div>
        </div>

        {filter === 'pending' ? (
          isLoading ? (
            <div className="card">
              <div className="divide-y divide-gray-200">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="px-6 py-4 animate-pulse">
                    <div className="h-5 bg-gray-200 rounded w-1/4 mb-2" />
                    <div className="h-4 bg-gray-200 rounded w-full mb-1" />
                    <div className="h-4 bg-gray-200 rounded w-2/3" />
                  </div>
                ))}
              </div>
            </div>
          ) : comments.length > 0 ? (
            <div className="card overflow-hidden">
              <div className="px-6 py-3 border-b border-gray-200 bg-gray-50 flex items-center">
                <input
                  type="checkbox"
                  checked={selectedIds.length === comments.length && comments.length > 0}
                  onChange={toggleSelectAll}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <span className="ml-3 text-sm font-medium text-gray-700">全选</span>
              </div>
              <div className="divide-y divide-gray-200">
                {comments.map((comment: any) => (
                  <div
                    key={comment.id}
                    className={`p-6 hover:bg-gray-50 transition-colors ${
                      selectedIds.includes(comment.id) ? 'bg-blue-50' : ''
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(comment.id)}
                        onChange={() => toggleSelect(comment.id)}
                        className="mt-1 w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
                              <span className="text-gray-600 font-medium">
                                {comment.user?.displayName?.[0] || comment.user?.username?.[0] || 'U'}
                              </span>
                            </div>
                            <div>
                              <p className="font-medium text-gray-900">
                                {comment.user?.displayName || comment.user?.username}
                              </p>
                              <p className="text-xs text-gray-500">{comment.user?.email}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-sm text-gray-500">
                            <span>{formatDate(comment.createdAt)}</span>
                            {comment.ipAddress && (
                              <span className="text-xs text-gray-400">IP: {comment.ipAddress}</span>
                            )}
                          </div>
                        </div>
                        <div className="bg-gray-50 rounded-lg p-4 mb-3">
                          <p className="text-gray-700">{comment.content}</p>
                        </div>
                        <div className="text-sm text-gray-500 mb-3">
                          评论于: <span className="font-medium text-gray-700">{comment.episode?.title}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => approveMutation.mutate(comment.id)}
                            className="px-3 py-1.5 text-sm font-medium text-green-700 bg-green-50 hover:bg-green-100 rounded-md transition-colors"
                          >
                            ✓ 通过
                          </button>
                          <button
                            onClick={() => rejectMutation.mutate(comment.id)}
                            className="px-3 py-1.5 text-sm font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-md transition-colors"
                          >
                            ✕ 拒绝
                          </button>
                          <button
                            onClick={() => spamMutation.mutate(comment.id)}
                            className="px-3 py-1.5 text-sm font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-md transition-colors"
                          >
                            ⚠ 垃圾
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="card">
              <div className="card-body text-center py-16">
                <svg className="w-16 h-16 mx-auto mb-4 text-green-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3 className="text-lg font-medium text-gray-900 mb-2">没有待审核的评论</h3>
                <p className="text-gray-500">干得漂亮！所有评论都已处理完毕</p>
              </div>
            </div>
          )
        ) : (
          <div className="card">
            <div className="card-body text-center py-16 text-gray-500">
              <p>请选择待审核评论</p>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
