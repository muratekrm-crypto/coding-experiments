/** @type {import('next').NextConfig} */
const nextConfig = {
  // A fully static site: it can be served from any file host, cached whole for
  // offline use, and wrapped by the mobile shell without a server.
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  transpilePackages: ['@avm/core'],
  reactStrictMode: true,
  // Deployments under a sub-path (previews) set NEXT_PUBLIC_BASE_PATH.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
};

export default nextConfig;
