import { useQuery, useMutation, useQueryClient } from 'react-query';
import Head from 'next/head';
import { useState } from 'react';
import { apiClient } from '../../lib/api';
import { formatDate } from '../../lib/utils';

export default function Sponsors() {
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    websiteUrl: '',
    logoUrl: '',
    description: '',
    affiliateCode: '',
    isActive: true,
    startsAt: '',
    endsAt: ''
  });

  const { data: shows } = useQuery('my-shows', () =>
    apiClient.get<any>('/shows/mine').then(res => res.data.data)
  );

  const [selectedShowId, setSelectedShowId] = useState(shows?.[0]?.id || '');

  const { data, isLoading } = useQuery(
    ['sponsors', selectedShowId],
    () => apiClient.get<any>('/sponsors/mine').then(res => res.data.sponsors),
    { enabled: !!shows?.length }
  );

  const sponsors = data?.filter((s: any) => s.showId === selectedShowId) || [];

  const deleteMutation = useMutation(
    (id: string) => apiClient.delete(`/sponsors/${id}`),
    { onSuccess: () => queryClient.invalidateQueries('sponsors') }
  );

  const createMutation = useMutation(
    (data: any) => apiClient.post('/sponsors', data),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('sponsors');
        setShowModal(false);
        setFormData({
          name: '',
          websiteUrl: '',
          logoUrl: '',
          description: '',
          affiliateCode: '',
          isActive: true,
          startsAt: '',
          endsAt: ''
        });
      }
    }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      ...formData,
      showId: selectedShowId,
      startsAt: formData.startsAt ? new Date(formData.startsAt).toISOString() : null,
      endsAt: formData.endsAt ? new Date(formData.endsAt).toISOString() : null
    });
  };

  return (
    <>
      <Head>
        <title>赞助管理 - 创作者中心</title>
      </Head>

      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">赞助管理</h1>
            <p className="text-gray-500 mt-1">管理您的节目赞助商和广告合作</p>
          </div>
          <div className="flex items-center gap-3">
            {shows && shows.length > 1 && (
              <select
                value={selectedShowId}
                onChange={(e) => setSelectedShowId(e.target.value)}
                className="form-input w-48"
              >
                {shows.map((show: any) => (
                  <option key={show.id} value={show.id}>{show.title}</option>
                ))}
              </select>
            )}
            <button
              onClick={() => setShowModal(true)}
              className="btn-primary"
            >
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              添加赞助商
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="card animate-pulse">
                <div className="h-32 bg-gray-200" />
                <div className="card-body">
                  <div className="h-5 bg-gray-200 rounded w-3/4 mb-2" />
                  <div className="h-4 bg-gray-200 rounded w-full mb-1" />
                  <div className="h-4 bg-gray-200 rounded w-2/3" />
                </div>
              </div>
            ))}
          </div>
        ) : sponsors.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sponsors.map((sponsor: any) => (
              <div key={sponsor.id} className="card overflow-hidden">
                <div className="h-32 bg-gradient-to-br from-amber-100 to-orange-100 relative">
                  {sponsor.logoUrl ? (
                    <img src={sponsor.logoUrl} alt={sponsor.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <span className="text-5xl">🤝</span>
                    </div>
                  )}
                  <div className="absolute top-3 right-3">
                    <span className={`badge ${sponsor.isActive ? 'badge-success' : 'badge-gray'}`}>
                      {sponsor.isActive ? '启用' : '停用'}
                    </span>
                  </div>
                </div>
                <div className="card-body">
                  <h3 className="text-lg font-semibold text-gray-900 mb-1">{sponsor.name}</h3>
                  <p className="text-sm text-gray-500 mb-3">{sponsor._count?.placements || 0} 次投放</p>
                  {sponsor.description && (
                    <p className="text-sm text-gray-600 mb-3 line-clamp-2">{sponsor.description}</p>
                  )}
                  {sponsor.affiliateCode && (
                    <p className="text-xs text-blue-600 font-mono bg-blue-50 px-2 py-1 rounded inline-block mb-3">
                      优惠码: {sponsor.affiliateCode}
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                    <span className="text-xs text-gray-400">
                      {formatDate(sponsor.createdAt)}
                    </span>
                    <div className="flex items-center gap-1">
                      <a
                        href={sponsor.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </a>
                      <button
                        onClick={() => {
                          if (confirm('确定删除此赞助商吗？')) {
                            deleteMutation.mutate(sponsor.id);
                          }
                        }}
                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card">
            <div className="card-body text-center py-16">
              <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 mb-2">还没有赞助商</h3>
              <p className="text-gray-500 mb-6">添加您的第一个赞助商，开始广告合作</p>
              <button onClick={() => setShowModal(true)} className="btn-primary">
                添加第一个赞助商
              </button>
            </div>
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold text-gray-900">添加赞助商</h3>
                <button
                  onClick={() => setShowModal(false)}
                  className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="form-label">赞助商名称 *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                  className="form-input"
                  placeholder="如：科技好物商城"
                  required
                />
              </div>

              <div>
                <label className="form-label">网站链接 *</label>
                <input
                  type="url"
                  value={formData.websiteUrl}
                  onChange={(e) => setFormData(prev => ({ ...prev, websiteUrl: e.target.value }))}
                  className="form-input"
                  placeholder="https://example.com"
                  required
                />
              </div>

              <div>
                <label className="form-label">Logo URL</label>
                <input
                  type="url"
                  value={formData.logoUrl}
                  onChange={(e) => setFormData(prev => ({ ...prev, logoUrl: e.target.value }))}
                  className="form-input"
                  placeholder="https://example.com/logo.png"
                />
              </div>

              <div>
                <label className="form-label">描述</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  className="form-input h-24 resize-none"
                  placeholder="简要介绍赞助商"
                />
              </div>

              <div>
                <label className="form-label">优惠码</label>
                <input
                  type="text"
                  value={formData.affiliateCode}
                  onChange={(e) => setFormData(prev => ({ ...prev, affiliateCode: e.target.value }))}
                  className="form-input font-mono"
                  placeholder="如：PODCAST10"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="form-label">生效时间</label>
                  <input
                    type="datetime-local"
                    value={formData.startsAt}
                    onChange={(e) => setFormData(prev => ({ ...prev, startsAt: e.target.value }))}
                    className="form-input"
                  />
                </div>
                <div>
                  <label className="form-label">失效时间</label>
                  <input
                    type="datetime-local"
                    value={formData.endsAt}
                    onChange={(e) => setFormData(prev => ({ ...prev, endsAt: e.target.value }))}
                    className="form-input"
                  />
                </div>
              </div>

              <div className="flex items-center">
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive}
                  onChange={(e) => setFormData(prev => ({ ...prev, isActive: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="isActive" className="ml-2 text-sm text-gray-700">
                  立即可用
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-secondary"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isLoading}
                  className="btn-primary"
                >
                  {createMutation.isLoading ? '添加中...' : '添加赞助商'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
