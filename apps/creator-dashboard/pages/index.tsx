import { useQuery } from 'react-query';
import Link from 'next/link';
import Head from 'next/head';
import { apiClient } from '../lib/api';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell
} from 'recharts';

const COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444'];

export default function Dashboard() {
  const { data: overview, isLoading } = useQuery('overview', () =>
    apiClient.get<any>('/analytics/overview').then(res => res.data.overview)
  );

  const { data: analytics } = useQuery('analytics', () =>
    apiClient.get<any>('/shows').then(async (showsRes) => {
      const shows = showsRes.data.data as any[];
      if (shows.length === 0) return null;
      const firstShowId = shows[0].id;
      return apiClient.get<any>(`/analytics/show/${firstShowId}?period=30d`).then(res => res.data.analytics);
    }),
    { enabled: !!overview?.shows?.length }
  );

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  return (
    <>
      <Head>
        <title>仪表盘 - 创作者中心</title>
      </Head>

      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">仪表盘</h1>
          <div className="flex items-center space-x-3">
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="card animate-pulse">
                <div className="card-body">
                  <div className="h-4 bg-gray-200 rounded w-1/4 mb-4" />
                  <div className="h-8 bg-gray-200 rounded w-1/2 mb-2" />
                  <div className="h-4 bg-gray-200 rounded w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="card">
              <div className="card-body">
                <p className="text-sm font-medium text-gray-500">节目数量</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">
                  {formatNumber(overview?.shows?.length || 0)}
                </p>
                <p className="text-sm text-green-600 mt-1">管理您的播客节目</p>
              </div>
            </div>

            <div className="card">
              <div className="card-body">
                <p className="text-sm font-medium text-gray-500">单集总数</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">
                  {formatNumber(overview?.totalEpisodes || 0)}
                </p>
                <p className="text-sm text-blue-600 mt-1">已发布的所有单集</p>
              </div>
            </div>

            <div className="card">
              <div className="card-body">
                <p className="text-sm font-medium text-gray-500">总下载量</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">
                  {formatNumber(overview?.totalDownloads || 0)}
                </p>
                <p className="text-sm text-purple-600 mt-1">累计下载次数</p>
              </div>
            </div>

            <div className="card">
              <div className="card-body">
                <p className="text-sm font-medium text-gray-500">待审核评论</p>
                <p className="text-3xl font-bold text-gray-900 mt-1">
                  {formatNumber(overview?.pendingComments || 0)}
                </p>
                <p className="text-sm text-amber-600 mt-1">需要您的审核</p>
              </div>
            </div>
          </div>
        )}

        {analytics && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="card lg:col-span-2">
              <div className="card-header">
                <h3 className="text-lg font-semibold text-gray-900">下载趋势 (近30天)</h3>
              </div>
              <div className="card-body h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.daily}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(value) => {
                        const d = new Date(value);
                        return `${d.getMonth() + 1}/${d.getDate()}`;
                      }}
                      stroke="#9ca3af"
                    />
                    <YAxis stroke="#9ca3af" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#fff',
                        border: '1px solid #e5e7eb',
                        borderRadius: '8px',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="downloads"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      dot={false}
                      name="下载量"
                    />
                    <Line
                      type="monotone"
                      dataKey="newSubscribers"
                      stroke="#8b5cf6"
                      strokeWidth={2}
                      dot={false}
                      name="新增订阅"
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-semibold text-gray-900">下载设备分布</h3>
              </div>
              <div className="card-body h-80">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.byDevice}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ type, percent }) => `${type} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="count"
                    >
                      {analytics.byDevice?.map((_: any, index: number) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {analytics?.byCountry && (
          <div className="card">
            <div className="card-header">
              <h3 className="text-lg font-semibold text-gray-900">下载地区分布 (TOP 10)</h3>
            </div>
            <div className="card-body h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.byCountry.slice(0, 10)} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                  <XAxis type="number" stroke="#9ca3af" />
                  <YAxis
                    dataKey="country"
                    type="category"
                    stroke="#9ca3af"
                    width={80}
                  />
                  <Tooltip />
                  <Bar dataKey="count" fill="#3b82f6" name="下载量" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">最近发布的单集</h3>
              <Link href="/episodes" className="text-sm text-blue-600 hover:text-blue-700">
                查看全部 →
              </Link>
            </div>
            <div className="divide-y divide-gray-200">
              {overview?.recentEpisodes?.slice(0, 5).map((episode: any) => (
                <div key={episode.id} className="px-6 py-4 flex items-center justify-between">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-900 truncate">{episode.title}</p>
                    <p className="text-sm text-gray-500">{episode.show?.title}</p>
                  </div>
                  <div className="text-right">
                    <span className={`badge ${
                      episode.status === 'PUBLISHED' ? 'badge-success' :
                      episode.status === 'SCHEDULED' ? 'badge-warning' : 'badge-gray'
                    }`}>
                      {episode.status === 'PUBLISHED' ? '已发布' :
                       episode.status === 'SCHEDULED' ? '已定时' :
                       episode.status === 'DRAFT' ? '草稿' : '已归档'}
                    </span>
                  </div>
                </div>
              ))}
              {!overview?.recentEpisodes?.length && (
                <div className="px-6 py-8 text-center text-gray-500">
                  暂无单集，<Link href="/episodes/new" className="text-blue-600">创建第一个单集</Link>
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">热门单集</h3>
              <Link href="/analytics" className="text-sm text-blue-600 hover:text-blue-700">
                查看分析 →
              </Link>
            </div>
            <div className="divide-y divide-gray-200">
              {overview?.topEpisodes?.slice(0, 5).map((episode: any, index: number) => (
                <div key={episode.id} className="px-6 py-4 flex items-center">
                  <span className="flex-shrink-0 w-6 h-6 bg-gray-100 rounded-full flex items-center justify-center text-xs font-medium text-gray-600 mr-3">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-gray-900 truncate">{episode.title}</p>
                    <p className="text-sm text-gray-500">{episode.show?.title}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-gray-900">{episode._count?.downloadLogs || 0}</p>
                    <p className="text-xs text-gray-500">下载</p>
                  </div>
                </div>
              ))}
              {!overview?.topEpisodes?.length && (
                <div className="px-6 py-8 text-center text-gray-500">
                  暂无数据
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
