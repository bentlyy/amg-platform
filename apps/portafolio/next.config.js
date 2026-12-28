const path = require('node:path')

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.join(__dirname, '..', '..'),
  images: { unoptimized: true },
  async headers() {
    // Do not cache private responses or let crawlers index access / API flows.
    // No changes to cookies, redirects, credentials or access guards.
    return [
      ...['/hub/:path*', '/auth/:path*', '/api/:path*'].map(source => ({
        source,
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
        ],
      })),
      {
        source: '/images/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]
  },
}

module.exports = nextConfig
