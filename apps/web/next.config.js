/** @type {import('next').NextConfig} */
const nextConfig = {
  // Only transpile packages that actually exist in the workspace
  transpilePackages: ['@neuraldash/types'],

  // Required for `next start` in Docker (standalone output bundles server + deps)
  output: 'standalone',

  experimental: {
    optimizePackageImports: ['echarts', 'lucide-react'],
  },

  images: {
    // images.domains is deprecated in Next.js 14 — use remotePatterns
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
      },
      // Supabase storage is optional — only needed if using Supabase for avatar hosting
      // {
      //   protocol: 'https',
      //   hostname: '**.supabase.co',
      // },
    ],
  },

  async headers() {
    return [
      {
        // Allow embedding public dashboards in iframes
        source: '/embed/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'ALLOWALL' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
