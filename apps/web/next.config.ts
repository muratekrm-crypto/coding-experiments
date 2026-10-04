import type { NextConfig } from 'next';

/*
 * The browser only talks to this origin: /api and /graphql are proxied to the API
 * (in production a reverse proxy usually routes them directly; this keeps a single
 * origin either way, so session cookies and CSRF protection work unchanged).
 */
const apiOrigin = (process.env.API_INTERNAL_URL ?? 'http://localhost:4000').replace(/\/$/, '');

const config: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  // Do not generate AGENTS.md/CLAUDE.md in the app directory during `next dev`.
  agentRules: false,
  transpilePackages: ['@nexus/shared'],
  // The shared package is TypeScript source with Node-style ".js" import specifiers;
  // webpack maps them to the .ts files (Turbopack has no equivalent yet, so the app
  // builds with webpack: `next dev --webpack`, `next build --webpack`).
  webpack: (config: { resolve: { extensionAlias?: Record<string, string[]> } }) => {
    config.resolve.extensionAlias = { '.js': ['.ts', '.tsx', '.js'], '.mjs': ['.mts', '.mjs'] };
    return config;
  },
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${apiOrigin}/api/:path*` },
      { source: '/graphql', destination: `${apiOrigin}/graphql` },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default config;
