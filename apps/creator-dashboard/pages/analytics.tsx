import { useQuery } from 'react-query';
import Head from 'next/head';
import { useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area,
  ResponsiveContainer
} from 'recharts';
import { apiClient } from '../../lib/api';
import { formatDate, formatBytes } from '../../lib/utils';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#06B6D4'];

export default function Analytics() {
  const [showId, setShowId] = useState<string | null>(null);
  const [period, setPeriod] = useState('7d');

  const { data: shows } = useQuery('my-shows', () =>
    apiClient.get<any>('/shows/mine').then(res => res.data.data)
  );

  const { data: analytics } = useQuery(
    ['analytics', showId, period],
    () => {
      if (!showId) return null;
      return apiClient.get<any>(`/analytics/show/${showId}?period=${period}`).then(res => res.data);
    },
    { enabled: !!showId }
  );

  const { data: episodeAnalytics } = useQuery(
    ['episode-analytics', showId, period],
    () => {
      if (!showId) return null;
      return apiClient.get<any>(`/analytics/show/${showId}/episodes?period=${period}`).then(res => res.data);
    },
    { enabled: !!showId }
  );

  const currentShow = shows?.find((s: any) => s.id === showId);

  return (
    <>
      <Head>
        <title>数据分析 - 创作者中心</title>
      </Head>

      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">数据分析</h1>
            <p className="text-gray-500 mt-1">深入了解您的听众和节目表现</p>
          </div>
          <div className="flex items-center gap-3">
            <select
              value={showId || ''}
              onChange={(e) => setShowId(e.target.value || null)}
              className="form-input w-48"
            >
              <option value="">选择节目</option>
              {shows?.map((show: any) => (
                <option key={show.id} value={show.id}>{show.title}</option>
              ))}
            </select>
            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
              {[
                { key: '7d', label: '7天' },
                { key: '30d', label: '30天' },
                { key: '90d', label: '90天' }
              ].map((p) => (
                <button
                  key={p.key}
                  onClick={() => setPeriod(p.key)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
                    period === p.key
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {!showId ? (
          <div className="card">
            <div className="card-body text-center py-16">
              <svg className="w-16 h-16 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 mb-2">选择一个节目</h3>
              <p className="text-gray-500">从上方下拉菜单选择要查看的节目数据</p>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="card">
                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">总下载量</p>
                      <p className="text-3xl font-bold text-gray-900 mt-1">
                        {analytics?.summary?.totalDownloads?.toLocaleString() || 0}
                      </p>
                    </div>
                    <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                      <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                    </div>
                  </div>
                  {analytics?.summary?.downloadChange !== undefined && (
                    <p className={`text-sm mt-2 ${analytics.summary.downloadChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {analytics.summary.downloadChange >= 0 ? '↑' : '↓'} {Math.abs(analytics.summary.downloadChange)}% 相比上期
                    </p>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">订阅数</p>
                      <p className="text-3xl font-bold text-gray-900 mt-1">
                        {analytics?.summary?.totalSubscriptions?.toLocaleString() || 0}
                      </p>
                    </div>
                    <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                      <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                    </div>
                  </div>
                  {analytics?.summary?.subscriptionChange !== undefined && (
                    <p className={`text-sm mt-2 ${analytics.summary.subscriptionChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {analytics.summary.subscriptionChange >= 0 ? '↑' : '↓'} {Math.abs(analytics.summary.subscriptionChange)}% 相比上期
                    </p>
                  )}
                </div>
              </div>

              <div className="card">
                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">累计播放时长</p>
                      <p className="text-3xl font-bold text-gray-900 mt-1">
                        {Math.round(analytics?.summary?.totalPlayTime || 0).toLocaleString()}
                        <span className="text-lg ml-1">小时</span>
                      </p>
                    </div>
                    <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center">
                      <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-500">平均单集下载</p>
                      <p className="text-3xl font-bold text-gray-900 mt-1">
                        {Math.round(analytics?.summary?.avgDownloadsPerEpisode || 0).toLocaleString()}
                      </p>
                    </div>
                    <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                      <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="card">
                <div className="card-header">
                  <h3 className="text-lg font-semibold text-gray-900">下载趋势</h3>
                </div>
                <div className="card-body">
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics?.downloadsTrend || []}>
                        <defs>
                          <linearGradient id="colorDownloads" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <YAxis tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '8px',
                            border: '1px solid #e5e7eb',
                            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="downloads"
                          stroke="#3B82F6"
                          fill="url(#colorDownloads)"
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h3 className="text-lg font-semibold text-gray-900">订阅增长</h3>
                </div>
                <div className="card-body">
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={analytics?.subscriptionsTrend || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <YAxis tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '8px',
                            border: '1px solid #e5e7eb',
                            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'
                          }}
                        />
                        <Line
                          type="monotone"
                          dataKey="total"
                          stroke="#10B981"
                          strokeWidth={2}
                          dot={{ r: 4 }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h3 className="text-lg font-semibold text-gray-900">收听设备分布</h3>
                </div>
                <div className="card-body">
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analytics?.devices || []}
                          cx="50%"
                          cy="50%"
                          innerRadius={60}
                          outerRadius={100}
                          paddingAngle={2}
                          dataKey="count"
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                          labelLine={false}
                        >
                          {analytics?.devices?.map((entry: any, index: number) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <h3 className="text-lg font-semibold text-gray-900">热门收听应用</h3>
                </div>
                <div className="card-body">
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics?.apps || []} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis type="number" tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <YAxis
                          type="category"
                          dataKey="name"
                          tick={{ fontSize: 12 }}
                          stroke="#9CA3AF"
                          width={120}
                        />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '8px',
                            border: '1px solid #e5e7eb',
                            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'
                          }}
                        />
                        <Bar dataKey="count" fill="#F59E0B" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="card lg:col-span-2">
                <div className="card-header">
                  <h3 className="text-lg font-semibold text-gray-900">地区分布</h3>
                </div>
                <div className="card-body">
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics?.regions || []}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="region" tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <YAxis tick={{ fontSize: 12 }} stroke="#9CA3AF" />
                        <Tooltip
                          contentStyle={{
                            borderRadius: '8px',
                            border: '1px solid #e5e7eb',
                            boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)'
                          }}
                        />
                        <Bar dataKey="downloads" fill="#8B5CF6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="card lg:col-span-2">
                <div className="card-header">
                  <h3 className="text-lg font-semibold text-gray-900">单集表现排名</h3>
                </div>
                <div className="card-body">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">排名</th>
                          <th className="text-left py-3 px-4 text-sm font-medium text-gray-500">单集标题</th>
                          <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">下载量</th>
                          <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">播放时长(小时)</th>
                          <th className="text-right py-3 px-4 text-sm font-medium text-gray-500">评论数</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {episodeAnalytics?.episodes?.slice(0, 10).map((ep: any, index: number) => (
                          <tr key={ep.id} className="hover:bg-gray-50">
                            <td className="py-3 px-4">
                              <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                                index === 0 ? 'bg-yellow-100 text-yellow-700' :
                                index === 1 ? 'bg-gray-100 text-gray-700' :
                                index === 2 ? 'bg-orange-100 text-orange-700' :
                                'bg-gray-50 text-gray-600'
                              }`}>
                                {index + 1}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-gray-900 truncate max-w-xs">{ep.title}</p>
                              <p className="text-xs text-gray-500">{formatDate(ep.publishAt)}</p>
                            </td>
                            <td className="py-3 px-4 text-right font-medium text-gray-900">
                              {ep._count?.downloadLogs?.toLocaleString() || 0}
                            </td>
                            <td className="py-3 px-4 text-right text-gray-600">
                              {ep.analytics?.totalPlayTime ? Math.round(ep.analytics.totalPlayTime).toLocaleString() : 0}
                            </td>
                            <td className="py-3 px-4 text-right text-gray-600">
                              {ep._count?.comments || 0}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
