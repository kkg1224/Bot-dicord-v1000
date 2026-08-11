/** إعدادات Next.js — تُبنى الحزم المحلية من مصدرها داخل المستودع. */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    serverActions: {
      bodySizeLimit: '1mb',
    },
  },
};

export default nextConfig;
