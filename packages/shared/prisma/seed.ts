import { PrismaClient, UserRole } from '@prisma/client';
import { hashPassword } from '../src/utils';

const prisma = new PrismaClient();

async function main() {
  const adminPassword = await hashPassword('admin123');
  const creatorPassword = await hashPassword('creator123');
  const userPassword = await hashPassword('user123');

  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      email: 'admin@example.com',
      username: 'admin',
      passwordHash: adminPassword,
      displayName: '系统管理员',
      role: UserRole.ADMIN
    }
  });

  const creator = await prisma.user.upsert({
    where: { email: 'creator@example.com' },
    update: {},
    create: {
      email: 'creator@example.com',
      username: 'creator',
      passwordHash: creatorPassword,
      displayName: '播客创作者',
      role: UserRole.CREATOR,
      bio: '热爱播客创作，分享有趣的故事和知识。'
    }
  });

  const user = await prisma.user.upsert({
    where: { email: 'user@example.com' },
    update: {},
    create: {
      email: 'user@example.com',
      username: 'user',
      passwordHash: userPassword,
      displayName: '普通用户',
      role: UserRole.USER
    }
  });

  const show = await prisma.show.upsert({
    where: { slug: 'tech-talk' },
    update: {},
    create: {
      userId: creator.id,
      title: '科技漫谈',
      slug: 'tech-talk',
      description: '每周聊聊最新的科技趋势、产品评测和行业动态。',
      language: 'zh-CN',
      category: 'Technology',
      authorName: '科技漫谈',
      authorEmail: 'hello@techtalk.example.com',
      websiteUrl: 'https://techtalk.example.com',
      explicit: false
    }
  });

  const episode1 = await prisma.episode.upsert({
    where: { showId_slug: { showId: show.id, slug: 'episode-1' } },
    update: {},
    create: {
      showId: show.id,
      title: 'AI 时代的内容创作',
      slug: 'episode-1',
      description: '探讨人工智能如何改变内容创作的方式，以及创作者应该如何适应这个新时代。',
      shownotes: `## 本期要点

1. AI 工具的崛起
2. 创作效率的提升
3. 版权与伦理问题
4. 未来展望

## 相关链接

- [OpenAI](https://openai.com)
- [Midjourney](https://www.midjourney.com)`,
      duration: 2700,
      publishAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      status: 'PUBLISHED',
      episodeNumber: 1,
      seasonNumber: 1
    }
  });

  const episode2 = await prisma.episode.upsert({
    where: { showId_slug: { showId: show.id, slug: 'episode-2' } },
    update: {},
    create: {
      showId: show.id,
      title: '独立开发者的生存之道',
      slug: 'episode-2',
      description: '分享独立开发者如何从零开始，构建可持续的产品和收入。',
      shownotes: '## 本期要点\n\n1. 产品定位\n2. 技术选型\n3. 营销策略\n4. 变现模式',
      duration: 3240,
      publishAt: new Date(Date.now()),
      status: 'PUBLISHED',
      episodeNumber: 2,
      seasonNumber: 1
    }
  });

  await prisma.chapter.createMany({
    skipDuplicates: true,
    data: [
      {
        episodeId: episode1.id,
        startTime: 0,
        endTime: 180,
        title: '开场白',
        description: '介绍本期话题和嘉宾'
      },
      {
        episodeId: episode1.id,
        startTime: 180,
        endTime: 900,
        title: 'AI 工具的崛起',
        description: '讨论主流 AI 创作工具'
      },
      {
        episodeId: episode1.id,
        startTime: 900,
        endTime: 1800,
        title: '创作效率革命',
        description: 'AI 如何提升创作效率'
      },
      {
        episodeId: episode1.id,
        startTime: 1800,
        endTime: 2700,
        title: '未来展望与问答',
        description: '展望未来发展，回答听众问题'
      }
    ]
  });

  const sponsor = await prisma.sponsor.create({
    data: {
      showId: show.id,
      name: '科技好物商城',
      websiteUrl: 'https://shop.example.com',
      description: '专注科技产品的在线商城',
      affiliateCode: 'TECHTALK10',
      isActive: true
    }
  });

  await prisma.sponsorPlacement.create({
    data: {
      episodeId: episode1.id,
      sponsorId: sponsor.id,
      position: 'pre-roll',
      startTime: 30,
      endTime: 60,
      customText: '本期节目由科技好物商城赞助播出',
      linkText: '使用优惠码 TECHTALK10 享受 9 折优惠'
    }
  });

  console.log('Seed data created successfully!');
  console.log('Admin: admin@example.com / admin123');
  console.log('Creator: creator@example.com / creator123');
  console.log('User: user@example.com / user123');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
