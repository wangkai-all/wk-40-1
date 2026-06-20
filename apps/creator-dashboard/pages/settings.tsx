import { useQuery, useMutation, useQueryClient } from 'react-query';
import Head from 'next/head';
import { useState } from 'react';
import { apiClient } from '../../lib/api';
import { formatDate } from '../../lib/utils';

const THEMES = [
  { id: 'light', name: '浅色主题', preview: 'bg-white text-gray-900' },
  { id: 'dark', name: '深色主题', preview: 'bg-gray-900 text-white' },
  { id: 'ocean', name: '海洋蓝', preview: 'bg-blue-50 text-blue-900' },
  { id: 'forest', name: '森林绿', preview: 'bg-green-50 text-green-900' },
  { id: 'sunset', name: '日落橙', preview: 'bg-orange-50 text-orange-900' },
  { id: 'purple', name: '典雅紫', preview: 'bg-purple-50 text-purple-900' }
];

export default function Settings() {
  const queryClient = useQueryClient();
  const [showId, setShowId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('general');
  const [showApiKey, setShowApiKey] = useState<string | null>(null);

  const { data: shows } = useQuery('my-shows', () =>
    apiClient.get<any>('/shows/mine').then(res => res.data.data)
  );

  const currentShow = shows?.find((s: any) => s.id === showId);

  const { data: profile } = useQuery('profile', () =>
    apiClient.get<any>('/users/profile').then(res => res.data)
  );

  const { data: apiKeys } = useQuery('api-keys', () =>
    apiClient.get<any>('/users/api-keys').then(res => res.data),
    { enabled: activeTab === 'api' }
  );

  const updateProfile = useMutation(
    (data: any) => apiClient.patch('/users/profile', data),
    { onSuccess: () => queryClient.invalidateQueries('profile') }
  );

  const updateShowTheme = useMutation(
    ({ showId, themeId }: { showId: string; themeId: string }) =>
      apiClient.patch(`/shows/${showId}/theme`, { themeId }),
    { onSuccess: () => queryClient.invalidateQueries('my-shows') }
  );

  const updateCustomDomain = useMutation(
    ({ showId, customDomain }: { showId: string; customDomain: string }) =>
      apiClient.patch(`/shows/${showId}/custom-domain`, { customDomain }),
    { onSuccess: () => queryClient.invalidateQueries('my-shows') }
  );

  const createApiKey = useMutation(
    (name: string) => apiClient.post('/users/api-keys', { name }),
    {
      onSuccess: (res) => {
        queryClient.invalidateQueries('api-keys');
        setShowApiKey(res.data.key);
      }
    }
  );

  const revokeApiKey = useMutation(
    (id: string) => apiClient.delete(`/users/api-keys/${id}`),
    { onSuccess: () => queryClient.invalidateQueries('api-keys') }
  );

  const [profileForm, setProfileForm] = useState({
    displayName: profile?.displayName || '',
    bio: profile?.bio || '',
    websiteUrl: profile?.websiteUrl || '',
    twitterHandle: profile?.twitterHandle || '',
    githubHandle: profile?.githubHandle || ''
  });

  const [newApiKeyName, setNewApiKeyName] = useState('');

  const tabs = [
    { id: 'general', label: '个人信息', icon: '👤' },
    { id: 'api', label: 'API 密钥', icon: '🔑' },
    { id: 'theme', label: '主题设置', icon: '🎨' },
    { id: 'domain', label: '自定义域名', icon: '🌐' }
  ];

  return (
    <>
      <Head>
        <title>设置 - 创作者中心</title>
      </Head>

      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">设置</h1>
          <p className="text-gray-500 mt-1">管理您的账户和节目设置</p>
        </div>

        <div className="flex flex-col lg:flex-row gap-6">
          <div className="w-full lg:w-64 flex-shrink-0">
            <nav className="bg-white rounded-xl shadow-sm border border-gray-200 p-2">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors ${
                    activeTab === tab.id
                      ? 'bg-blue-50 text-blue-700 font-medium'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  <span className="text-xl">{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </nav>
          </div>

          <div className="flex-1 min-w-0">
            {activeTab === 'general' && (
              <div className="card">
                <div className="card-header">
                  <h3 className="text-lg font-semibold text-gray-900">个人信息</h3>
                </div>
                <div className="card-body space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="form-label">用户名</label>
                      <input
                        type="text"
                        value={profile?.username || ''}
                        disabled
                        className="form-input bg-gray-50"
                      />
                    </div>
                    <div>
                      <label className="form-label">显示名称</label>
                      <input
                        type="text"
                        value={profileForm.displayName}
                        onChange={(e) => setProfileForm(prev => ({ ...prev, displayName: e.target.value }))}
                        className="form-input"
                        placeholder="您的显示名称"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="form-label">个人简介</label>
                      <textarea
                        value={profileForm.bio}
                        onChange={(e) => setProfileForm(prev => ({ ...prev, bio: e.target.value }))}
                        className="form-input h-24 resize-none"
                        placeholder="简要介绍一下自己"
                      />
                    </div>
                    <div>
                      <label className="form-label">个人网站</label>
                      <input
                        type="url"
                        value={profileForm.websiteUrl}
                        onChange={(e) => setProfileForm(prev => ({ ...prev, websiteUrl: e.target.value }))}
                        className="form-input"
                        placeholder="https://your-website.com"
                      />
                    </div>
                    <div>
                      <label className="form-label">Twitter</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">@</span>
                        <input
                          type="text"
                          value={profileForm.twitterHandle}
                          onChange={(e) => setProfileForm(prev => ({ ...prev, twitterHandle: e.target.value }))}
                          className="form-input pl-7"
                          placeholder="username"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="form-label">GitHub</label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">@</span>
                        <input
                          type="text"
                          value={profileForm.githubHandle}
                          onChange={(e) => setProfileForm(prev => ({ ...prev, githubHandle: e.target.value }))}
                          className="form-input pl-7"
                          placeholder="username"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="pt-4 border-t border-gray-200">
                    <button
                      onClick={() => updateProfile.mutate(profileForm)}
                      disabled={updateProfile.isLoading}
                      className="btn-primary"
                    >
                      {updateProfile.isLoading ? '保存中...' : '保存更改'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'api' && (
              <div className="space-y-6">
                <div className="card">
                  <div className="card-header flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-gray-900">API 密钥</h3>
                    <button
                      onClick={() => {
                        if (newApiKeyName.trim()) {
                          createApiKey.mutate(newApiKeyName);
                          setNewApiKeyName('');
                        }
                      }}
                      disabled={!newApiKeyName.trim() || createApiKey.isLoading}
                      className="btn-primary text-sm"
                    >
                      生成新密钥
                    </button>
                  </div>
                  <div className="card-body space-y-4">
                    <div>
                      <input
                        type="text"
                        value={newApiKeyName}
                        onChange={(e) => setNewApiKeyName(e.target.value)}
                        className="form-input"
                        placeholder="输入密钥用途，如：iPhone Shortcut"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newApiKeyName.trim()) {
                            createApiKey.mutate(newApiKeyName);
                            setNewApiKeyName('');
                          }
                        }}
                      />
                    </div>

                    {showApiKey && (
                      <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                        <div className="flex items-start gap-3">
                          <svg className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                          </svg>
                          <div className="flex-1">
                            <p className="text-sm font-medium text-green-900 mb-1">请立即复制您的 API 密钥，它将不再显示！</p>
                            <code className="block bg-white px-3 py-2 rounded text-sm font-mono text-gray-900 border border-green-200">
                              {showApiKey}
                            </code>
                            <button
                              onClick={() => navigator.clipboard.writeText(showApiKey)}
                              className="mt-2 text-sm text-green-700 hover:text-green-900"
                            >
                              📋 复制到剪贴板
                            </button>
                          </div>
                          <button
                            onClick={() => setShowApiKey(null)}
                            className="text-green-600 hover:text-green-800"
                          >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="divide-y divide-gray-200">
                      {apiKeys?.keys?.length > 0 ? (
                        apiKeys.keys.map((key: any) => (
                          <div key={key.id} className="py-4 flex items-center justify-between">
                            <div>
                              <p className="font-medium text-gray-900">{key.name}</p>
                              <p className="text-sm text-gray-500">
                                前缀: <code className="font-mono">{key.keyPrefix}</code> •
                                最后使用: {key.lastUsedAt ? formatDate(key.lastUsedAt) : '从未使用'}
                              </p>
                            </div>
                            <button
                              onClick={() => {
                                if (confirm('确定撤销此 API 密钥吗？这将立即失效。')) {
                                  revokeApiKey.mutate(key.id);
                                }
                              }}
                              className="px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-md transition-colors"
                            >
                              撤销
                            </button>
                          </div>
                        ))
                      ) : (
                        <div className="py-8 text-center text-gray-500">
                          <p>还没有创建 API 密钥</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'theme' && (
              <div className="space-y-6">
                <div className="card">
                  <div className="card-header">
                    <h3 className="text-lg font-semibold text-gray-900">选择节目</h3>
                  </div>
                  <div className="card-body">
                    <select
                      value={showId || ''}
                      onChange={(e) => setShowId(e.target.value || null)}
                      className="form-input w-full max-w-md"
                    >
                      <option value="">选择要设置主题的节目</option>
                      {shows?.map((show: any) => (
                        <option key={show.id} value={show.id}>{show.title}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {currentShow && (
                  <div className="card">
                    <div className="card-header">
                      <h3 className="text-lg font-semibold text-gray-900">主题设置 - {currentShow.title}</h3>
                    </div>
                    <div className="card-body">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {THEMES.map((theme) => (
                          <button
                            key={theme.id}
                            onClick={() => updateShowTheme.mutate({ showId: currentShow.id, themeId: theme.id })}
                            className={`p-4 rounded-xl border-2 transition-all ${
                              currentShow.themeId === theme.id
                                ? 'border-blue-500 ring-2 ring-blue-200'
                                : 'border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            <div className={`h-20 rounded-lg mb-3 ${theme.preview} flex items-center justify-center`}>
                              <span className="font-medium">预览</span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-gray-900">{theme.name}</span>
                              {currentShow.themeId === theme.id && (
                                <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'domain' && (
              <div className="space-y-6">
                <div className="card">
                  <div className="card-header">
                    <h3 className="text-lg font-semibold text-gray-900">选择节目</h3>
                  </div>
                  <div className="card-body">
                    <select
                      value={showId || ''}
                      onChange={(e) => setShowId(e.target.value || null)}
                      className="form-input w-full max-w-md"
                    >
                      <option value="">选择要设置域名的节目</option>
                      {shows?.map((show: any) => (
                        <option key={show.id} value={show.id}>{show.title}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {currentShow && (
                  <div className="card">
                    <div className="card-header">
                      <h3 className="text-lg font-semibold text-gray-900">自定义域名 - {currentShow.title}</h3>
                    </div>
                    <div className="card-body space-y-4">
                      <div>
                        <label className="form-label">自定义域名</label>
                        <input
                          type="text"
                          defaultValue={currentShow.customDomain || ''}
                          placeholder="podcast.yourdomain.com"
                          className="form-input max-w-md"
                          id="customDomainInput"
                        />
                        <p className="text-sm text-gray-500 mt-1">
                          请在您的 DNS 服务商添加 CNAME 记录，指向 <code className="font-mono bg-gray-100 px-1 rounded">cdn.podcast-host.com</code>
                        </p>
                      </div>

                      {currentShow.customDomain && (
                        <div className={`p-4 rounded-lg ${
                          currentShow.customDomainVerified
                            ? 'bg-green-50 border border-green-200'
                            : 'bg-amber-50 border border-amber-200'
                        }`}>
                          <div className="flex items-center gap-2">
                            {currentShow.customDomainVerified ? (
                              <>
                                <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span className="font-medium text-green-800">域名已验证</span>
                              </>
                            ) : (
                              <>
                                <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <span className="font-medium text-amber-800">等待 DNS 验证...</span>
                              </>
                            )}
                          </div>
                          <p className={`text-sm mt-1 ${
                            currentShow.customDomainVerified ? 'text-green-700' : 'text-amber-700'
                          }`}>
                            访问: <a href={`https://${currentShow.customDomain}`} target="_blank" rel="noopener noreferrer" className="underline">
                              {currentShow.customDomain}
                            </a>
                          </p>
                        </div>
                      )}

                      <div className="pt-4 border-t border-gray-200">
                        <button
                          onClick={() => {
                            const input = document.getElementById('customDomainInput') as HTMLInputElement;
                            updateCustomDomain.mutate({
                              showId: currentShow.id,
                              customDomain: input.value.trim()
                            });
                          }}
                          disabled={updateCustomDomain.isLoading}
                          className="btn-primary"
                        >
                          {updateCustomDomain.isLoading ? '保存中...' : '保存域名'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
