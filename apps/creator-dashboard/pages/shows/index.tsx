import { useQuery, useMutation, useQueryClient } from 'react-query';
import Link from 'next/link';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { useState } from 'react';
import { apiClient } from '../lib/api';
import { formatDate, generateSlug } from '../lib/utils';

export default function Shows() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    description: '',
    category: 'Technology',
    authorName: '',
    authorEmail: '',
    language: 'zh-CN'
  });

  const { data, isLoading } = useQuery('my-shows', () =>
    apiClient.get<any>('/shows/mine').then(res => res.data)
  );

  const deleteMutation = useMutation(
    (id: string) => apiClient.delete(`/shows/${id}`),
    {
      onSuccess: () => queryClient.invalidateQueries('my-shows')
    }
  );

  const createMutation = useMutation(
    (data: any) => apiClient.post('/shows', data),
    {
      onSuccess: () => {
        queryClient.invalidateQueries('my-shows');
        setShowModal(false);
        setFormData({
          title: '',
          slug: '',
          description: '',
          category: 'Technology',
          authorName: '',
          authorEmail: '',
          language: 'zh-CN'
        });
      }
    }
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate(formData);
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const title = e.target.value;
    setFormData(prev => ({
      ...prev,
      title,
      slug: generateSlug(title)
    }));
  };

  return (
    <>
      <Head>
        <title>节目管理 - 创作者中心</title>
      </Head>

      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">节目管理</h1>
          <button
            onClick={() => setShowModal(true)}
            className="btn-primary"
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            新建节目
          </button>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="card animate-pulse">
                <div className="aspect-video bg-gray-200" />
                <div className="card-body">
                  <div className="h-5 bg-gray-200 rounded w-3/4 mb-2" />
                  <div className="h-4 bg-gray-200 rounded w-1/2 mb-4" />
                  <div className="h-4 bg-gray-200 rounded w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : data?.data?.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.data.map((show: any) => (
              <div key={show.id} className="card overflow-hidden hover:shadow-lg transition-shadow">
                <div className="aspect-video bg-gradient-to-br from-blue-400 to-purple-500 relative">
                  {show.coverImageUrl ? (
                    <img src={show.coverImageUrl} alt={show.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-5xl">🎙️</div>
                  )}
                  <div className="absolute top-3 right-3">
                    <span className="badge badge-info">{show._count?.episodes || 0} 集</span>
                  </div>
                </div>
                <div className="card-body">
                  <h3 className="text-lg font-semibold text-gray-900 mb-1">{show.title}</h3>
                  <p className="text-sm text-gray-500 mb-3">{show.authorName}</p>
                  <p className="text-sm text-gray-600 line-clamp-2 mb-4">{show.description}</p>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="badge badge-gray">{show.category}</span>
                      <span className="badge badge-gray">{show.language}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-4 pt-4 border-t border-gray-100">
                    <Link
                      href={`/shows/${show.id}`}
                      className="flex-1 btn-secondary justify-center text-sm py-1.5"
                    >
                      管理
                    </Link>
                    <button
                      onClick={() => router.push(`/episodes/new?showId=${show.id}`)}
                      className="flex-1 btn-primary justify-center text-sm py-1.5"
                    >
                      发布单集
                    </Link>
                    <button
                      onClick={() => {
                        if (confirm('确定删除此节目吗？')) {
                          deleteMutation.mutate(show.id);
                        }
                      }}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card">
            <div className="card-body text-center py-16">
              <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 mb-2">还没有创建节目</h3>
              <p className="text-gray-500 mb-6">创建您的第一个播客节目，开始内容创作之旅</p>
              <button
                onClick={() => setShowModal(true)}
                className="btn-primary"
              >
                创建第一个节目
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
                <h3 className="text-xl font-semibold text-gray-900">新建节目</h3>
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
                <label className="form-label">节目名称 *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={handleTitleChange}
                  className="form-input"
                  placeholder="输入节目名称"
                  required
                />
              </div>

              <div>
                <label className="form-label">URL 别名 (Slug) *</label>
                <input
                  type="text"
                  value={formData.slug}
                  onChange={(e) => setFormData(prev => ({ ...prev, slug: e.target.value }))}
                  className="form-input"
                  placeholder="用于 URL，如 my-awesome-podcast"
                  required
                />
              </div>

              <div>
                <label className="form-label">节目描述 *</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                  className="form-input h-32 resize-none"
                  placeholder="描述您的播客节目内容"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="form-label">分类 *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                    className="form-input"
                    required
                  >
                    {['Arts', 'Business', 'Comedy', 'Education', 'Fiction', 'Health & Fitness', 'History', 'Kids & Family', 'Leisure', 'Music', 'News', 'Religion & Spirituality', 'Science', 'Society & Culture', 'Sports', 'Technology', 'True Crime', 'TV & Film'].map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="form-label">语言</label>
                  <input
                    type="text"
                    value={formData.language}
                    onChange={(e) => setFormData(prev => ({ ...prev, language: e.target.value }))}
                    className="form-input"
                    placeholder="zh-CN"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="form-label">作者名称 *</label>
                  <input
                    type="text"
                    value={formData.authorName}
                    onChange={(e) => setFormData(prev => ({ ...prev, authorName: e.target.value }))}
                    className="form-input"
                    placeholder="您的名字或工作室名称"
                    required
                  />
                </div>
                <div>
                  <label className="form-label">作者邮箱 *</label>
                  <input
                    type="email"
                    value={formData.authorEmail}
                    onChange={(e) => setFormData(prev => ({ ...prev, authorEmail: e.target.value }))}
                    className="form-input"
                    placeholder="your@email.com"
                    required
                  />
                </div>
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
                  {createMutation.isLoading ? '创建中...' : '创建节目'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
