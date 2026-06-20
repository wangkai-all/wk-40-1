/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['localhost', 'cdn.example.com'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:3001/api/v1/:path*',
      },
      {
        source: '/media/:path*',
        destination: 'http://localhost:3002/:path*',
      },
      {
        source: '/feeds/:path*',
        destination: 'http://localhost:3003/feeds/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
