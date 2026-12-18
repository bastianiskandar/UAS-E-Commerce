import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  // Coopera.exe builds and runs production in a separate folder so it never
  // mixes with the `npm run dev` cache.
  distDir: process.env.COOPERA_DIST || '.next',
  // The portable build (tools/portable) needs a standalone server that runs without the project folder.
  ...(process.env.COOPERA_STANDALONE === '1' && {
    output: 'standalone' as const,
    outputFileTracingRoot: process.cwd(),
  }),
  // Type and lint errors are caught by `npm run typecheck` and `npm run lint`.
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  // Native and driver packages stay outside the bundle.
  serverExternalPackages: ['@node-rs/argon2', 'pg'],
  poweredByHeader: false,
  experimental: {
    // Product photos are uploaded through a server action (3 MB limit enforced in code).
    serverActions: { bodySizeLimit: '4mb' },
  },
  // Old English addresses (bookmarks, the Android app) keep working.
  async redirects() {
    return [
      { source: '/login', destination: '/masuk', permanent: false },
      { source: '/register', destination: '/daftar', permanent: false },
      { source: '/dashboard', destination: '/admin', permanent: false },
      { source: '/connect', destination: '/admin/hubungkan', permanent: false },
    ];
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
