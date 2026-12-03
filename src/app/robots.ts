import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const siteUrl = (process.env.SITE_URL || 'https://merryandgather.vn').replace(/\/+$/, '');
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/cart', '/checkout', '/payment', '/api/'],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
