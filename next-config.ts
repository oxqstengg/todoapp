import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  typescript: {
    strictNullChecks: true,
  },
  eslint: {
    dirs: ['app', 'lib', 'tests'],
  },
};

export default nextConfig;
