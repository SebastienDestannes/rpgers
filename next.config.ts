import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  experimental: {
    // Next compare cette liste à l'hôte de l'en-tête Origin, sans schéma : `new URL(origin).host`.
    // Une valeur avec schéma ne peut donc jamais correspondre.
    serverActions: { allowedOrigins: ['localhost:3000', 'rpgers.gobelin-tech.online'] },
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          // 'unsafe-inline' reste requis par le script d'amorçage de Next. Le retirer demande un nonce.
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline'",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data:",
              "font-src 'self' data:",
              "connect-src 'self'",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "object-src 'none'",
            ].join('; '),
          },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
    ]
  },
}

export default nextConfig
