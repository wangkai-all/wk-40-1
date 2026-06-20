/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['localhost', 'cdn.example.com'],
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
    ];
  },
};

module.exports = nextConfig;
