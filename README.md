# 独立播客托管与 RSS 发布站

一个企业级、全功能的播客托管平台，支持音频处理、RSS Feed 生成、多节目管理、数据分析等完整功能。

## 🌟 功能特性

### 🎙️ 媒体处理
- **音频上传**：支持 MP3、WAV、M4A、AAC、OGG、FLAC 等主流格式
- **响度归一化**：基于 EBU R128 标准，自动调整到平台推荐响度（-16 LUFS）
- **多格式转码**：输出 MP3 (128kbps/192kbps/256kbps)、M4A、OGG 多种格式
- **CDN 分发**：支持 S3、Cloudflare、七牛、阿里云等 CDN 配置
- **批量处理**：异步任务队列，支持大规模并发处理

### 📝 内容管理
- **章节标记**：支持开始/结束时间、标题、描述、相关链接
- **Shownotes**：Markdown 格式，结构化的节目笔记
- **赞助口播**：灵活的广告位置管理（Pre-roll/Mid-roll/Post-roll）
- **评论审核**：单条/批量审核，垃圾内容标记，IP 记录
- **定时发布**：精确到分钟的定时发布，支持时区配置

### 📡 Feed 生成
- **多格式支持**：RSS 2.0、Atom 1.0、JSON Feed 1.1
- **平台扩展**：iTunes、Google Play、Podcast Index 命名空间
- **ETag 缓存**：弱验证 ETag，304 响应减少带宽消耗
- **缓存失效**：内容变更时自动触发缓存失效
- **订阅统计**：精确的订阅者计数和趋势分析

### 📊 数据分析
- **下载统计**：按日/周/月的下载量趋势
- **地理分布**：基于 MaxMind GeoIP2 的地区分析
- **设备识别**：User-Agent 解析，识别设备、OS、收听应用
- **播放时长**：估算累计收听时长
- **单集排名**：下载量、播放量、评论数综合排名

### 🎨 个性化
- **自定义主题**：6 套内置主题（浅色/深色/海洋蓝/森林绿/日落橙/典雅紫）
- **自定义域名**：CNAME + TXT 记录双重 DNS 验证
- **品牌定制**：自定义配色、字体、圆角、阴影等设计参数

### 🔐 安全与权限
- **JWT 认证**：短期访问令牌 + 长期刷新令牌
- **API Key**：程序化访问支持，细粒度权限控制
- **角色管理**：用户/创作者/管理员三级角色
- **评论过滤**：IP 追踪、垃圾内容检测

## 🏗️ 架构设计

### 微服务架构

```
┌─────────────────────────────────────────────────────────────────┐
│                         API Gateway                             │
└─────────────────────────────────────────────────────────────────┘
      │              │              │              │              │
      ▼              ▼              ▼              ▼              ▼
┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐    ┌─────────┐
│  API    │    │  Feed   │    │  Media  │    │Analytics│    │  Scheduler│
│ Server  │    │ Service │    │Pipeline │    │ Service │    │ Service │
└─────────┘    └─────────┘    └─────────┘    └─────────┘    └─────────┘
      │              │              │              │              │
      └──────────────┴──────────────┴──────────────┴──────────────┘
                                    │
                                    ▼
                     ┌──────────────────────────┐
                     │  PostgreSQL + Redis      │
                     │  Prisma ORM              │
                     └──────────────────────────┘
                                    │
                                    ▼
                     ┌──────────────────────────┐
                     │  Frontend Apps           │
                     │  - Public Site (Next.js) │
                     │  - Creator Dashboard     │
                     └──────────────────────────┘
```

### 技术栈

| 层级 | 技术选型 |
|------|---------|
| **前端** | Next.js 14, TypeScript, Tailwind CSS, React Query, Zustand, Recharts |
| **后端** | Node.js, Express, TypeScript, Bull (任务队列) |
| **数据库** | PostgreSQL, Prisma ORM, Redis (缓存/消息队列) |
| **媒体处理** | FFmpeg, FFprobe, EBU R128 |
| **认证** | JWT, bcrypt, API Key |
| **部署** | Docker, Nginx |

## 📁 项目结构

```
wk-40-1/
├── apps/
│   ├── public-site/          # 公开站点前端
│   │   ├── pages/
│   │   │   ├── index.tsx     # 首页
│   │   │   ├── shows/        # 节目详情
│   │   │   └── login.tsx     # 登录
│   │   ├── components/
│   │   │   ├── Player.tsx    # 音频播放器
│   │   │   └── ...
│   │   └── store/            # Zustand 状态管理
│   │
│   └── creator-dashboard/    # 创作者后台前端
│       ├── pages/
│       │   ├── index.tsx     # 仪表盘
│       │   ├── shows/        # 节目管理
│       │   ├── episodes/     # 单集管理
│       │   ├── comments.tsx  # 评论审核
│       │   ├── sponsors.tsx  # 赞助管理
│       │   ├── analytics.tsx # 数据分析
│       │   └── settings.tsx  # 系统设置
│       └── ...
│
├── packages/
│   ├── shared/               # 共享代码
│   │   ├── prisma/
│   │   │   └── schema.prisma # 数据库模型
│   │   └── src/
│   │       ├── types.ts      # Zod 验证与类型
│   │       ├── themes.ts     # 主题系统
│   │       ├── utils.ts      # 工具函数
│   │       └── constants.ts  # 常量定义
│   │
│   ├── api-server/           # API 服务
│   │   └── src/
│   │       ├── routes/       # API 路由
│   │       ├── middleware/   # 中间件
│   │       └── auth.ts       # 认证逻辑
│   │
│   ├── feed-service/         # Feed 生成服务
│   │   └── src/
│   │       ├── generator.ts  # RSS/Atom/JSON 生成
│   │       ├── cache.ts      # ETag 缓存策略
│   │       └── scheduler.ts  # 定时发布调度
│   │
│   ├── media-pipeline/       # 媒体处理服务
│   │   └── src/
│   │       ├── transcoder.ts # FFmpeg 转码
│   │       ├── loudness.ts   # 响度归一化
│   │       ├── cdn.ts        # CDN 分发
│   │       └── queue.ts      # 任务队列
│   │
│   └── analytics/            # 分析服务
│       └── src/
│           ├── parser.ts     # UA/GeoIP 解析
│           └── aggregator.ts # 数据聚合
│
├── package.json              # Monorepo 根配置
├── tsconfig.base.json        # TypeScript 配置
└── .env.example              # 环境变量模板
```

## 🚀 快速开始

### 环境要求

- Node.js >= 18
- PostgreSQL >= 14
- Redis >= 7
- FFmpeg >= 5 (带 loudnorm 滤镜)

### 安装依赖

```bash
npm install
```

### 配置环境变量

```bash
cp .env.example .env
```

编辑 `.env` 文件，填入必要的配置：

```env
# 数据库
DATABASE_URL="postgresql://user:password@localhost:5432/podcast"

# Redis
REDIS_URL="redis://localhost:6379"

# JWT 密钥
JWT_SECRET="your-jwt-secret"

# FFmpeg 路径
FFMPEG_PATH="/usr/local/bin/ffmpeg"
FFPROBE_PATH="/usr/local/bin/ffprobe"

# GeoIP 数据库路径
GEOIP_DB_PATH="/path/to/GeoLite2-City.mmdb"
```

### 初始化数据库

```bash
npm run db:generate
npm run db:push
npm run db:seed
```

### 启动开发服务器

```bash
# 启动所有服务
npm run dev

# 或单独启动特定服务
npm run dev:api       # API 服务 (端口 3001)
npm run dev:feed      # Feed 服务 (端口 3002)
npm run dev:media     # 媒体服务 (端口 3003)
npm run dev:analytics # 分析服务 (端口 3004)
npm run dev:public    # 公开站点 (端口 3000)
npm run dev:creator   # 创作者后台 (端口 3001)
```

### 默认账户

- 管理员：`admin@example.com` / `password123`
- 创作者：`creator@example.com` / `password123`

## 📡 定时发布策略

### 双机制保障

1. **Cron 轮询（主要）**：每分钟检查 SCHEDULED 状态的单集
   - 精度：±30 秒
   - 可靠性：高，不受服务重启影响

2. **Redis Pub/Sub（实时）**：接收临时提前发布通知
   - 精度：实时
   - 用途：手动触发、紧急发布

### 发布流程

```
SCHEDULED (publishAt > now)
     │
     ▼  Cron 每分钟检查
publishAt <= now
     │
     ▼  事务更新
状态改为 PUBLISHED
     │
     ▼  触发缓存失效
invalidateFeedCache(showId)
     │
     ▼  发布通知
Redis PUBLISH "episode:published"
     │
     ▼  审计日志
记录发布时间、操作人
```

## 🔄 Feed ETag 策略

### ETag 生成

```typescript
// 使用 SHA-256 哈希内容，前缀 W/ 表示弱验证
function generateETag(content: string): string {
  const hash = crypto
    .createHash('sha256')
    .update(content)
    .digest('hex')
    .slice(0, 16);
  return `W/"${hash}"`;
}
```

### 缓存层次

```
Request → Redis 缓存 (TTL 5分钟)
              │
              ├─ 命中 → 比较 If-None-Match
              │          ├─ 匹配 → 304 Not Modified
              │          └─ 不匹配 → 200 OK + 内容
              │
              └─ 未命中 → DB FeedCache 表
                              │
                              ├─ 命中 → 写入 Redis → 返回
                              └─ 未命中 → 重新生成 → 写入 DB + Redis
```

### 缓存失效时机

1. 单集状态变更（发布/编辑/删除）
2. 节目信息更新
3. 章节/Shownotes 修改
4. 赞助口播变动
5. 手动刷新

### 性能优化

- 支持 gzip 压缩，ETag 使用弱验证避免压缩后验证失败
- 预热机制：热门节目 Feed 后台预生成
- 条件请求：`If-Modified-Since` + `If-None-Match` 双重校验

## 📊 API 文档

### Feed 接口

```
GET /feeds/:showSlug/rss     # RSS 2.0
GET /feeds/:showSlug/atom    # Atom 1.0
GET /feeds/:showSlug/json    # JSON Feed 1.1
GET /feeds/:showSlug/refresh # 手动刷新缓存
```

### 媒体接口

```
POST /api/v1/media/upload/:episodeId    # 上传音频
GET  /api/v1/media/status/:jobId        # 查询处理状态
POST /api/v1/media/analyze/:episodeId   # 响度分析
POST /api/v1/media/normalize/:episodeId # 响度归一化
```

### 创作者 API

```
GET    /api/shows/mine              # 我的节目
POST   /api/episodes                # 创建单集
PATCH  /api/episodes/:id            # 更新单集
POST   /api/comments/:id/approve    # 批准评论
POST   /api/comments/bulk-action    # 批量操作
PATCH  /api/shows/:id/theme-id      # 切换主题
PATCH  /api/shows/:id/custom-domain # 设置自定义域名
```

## 🔧 部署指南

### Docker 部署

```bash
# 构建镜像
docker-compose build

# 启动服务
docker-compose up -d
```

### Nginx 配置

```nginx
# 自定义域名支持
server {
    listen 80;
    server_name ~^(?!api\.)(?!feed\.)(?!media\.).+$;
    
    set $show_slug "";
    # 通过 Lua 或 map 查找自定义域名对应的节目
    
    proxy_pass http://public-site;
    proxy_set_header X-Podcast-Show $show_slug;
}
```

## 📈 性能指标

| 组件 | 指标 | 目标 |
|------|------|------|
| **Feed 生成** | 单节目 100 单集 | < 500ms |
| **音频转码** | 1小时 MP3 (128kbps) | < 30秒 |
| **响度分析** | 1小时音频 | < 10秒 |
| **Feed 缓存命中率** | ETag 304 比例 | > 70% |
| **API 响应** | P95 延迟 | < 200ms |

## 🛡️ 安全最佳实践

1. **输入验证**：所有 API 参数使用 Zod schema 验证
2. **速率限制**：IP 级别的请求频率限制
3. **CORS 配置**：严格的跨域策略
4. **SQL 注入防护**：使用 Prisma 参数化查询
5. **XSS 防护**：内容渲染转义，CSP 响应头
6. **审计日志**：所有关键操作记录操作人、IP、时间

## 🤝 贡献指南

1. Fork 项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

## 📄 许可证

本项目采用 MIT 许可证 - 详见 [LICENSE](LICENSE) 文件

## 🔗 相关链接

- [RSS 2.0 规范](https://www.rssboard.org/rss-specification)
- [Atom 1.0 规范](https://datatracker.ietf.org/doc/html/rfc4287)
- [JSON Feed 1.1 规范](https://jsonfeed.org/version/1.1)
- [EBU R128 响度标准](https://tech.ebu.ch/docs/r/r128.pdf)
- [iTunes 播客规范](https://help.apple.com/itc/podcasts_connect/#/itcb54353390)

---

**如有问题或建议，欢迎提交 Issue！** 🎧
