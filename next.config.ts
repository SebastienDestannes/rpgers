import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  experimental: {
    serverActions: { allowedOrigins: ['localhost:3000', 'rpgers.gobelin-tech.online'] },
  },
}

export default nextConfig