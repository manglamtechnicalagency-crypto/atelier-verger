import type { NextConfig } from 'next';

const isStaticExport = process.env.CF_EXPORT === '1';

const nextConfig: NextConfig = {
  transpilePackages: ['three'],
  reactStrictMode: true,
  devIndicators: false,
  ...(isStaticExport
    ? {
        output: 'export' as const,
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
