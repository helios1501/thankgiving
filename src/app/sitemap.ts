import type { MetadataRoute } from 'next';
import { getPublicStoreCatalog } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = (process.env.SITE_URL || 'https://merryandgather.vn').replace(/\/+$/, '');
  const { products } = await getPublicStoreCatalog();
  const now = new Date();

  return [
    { url: `${siteUrl}/`, lastModified: now },
    { url: `${siteUrl}/collections`, lastModified: now },
    ...products.map((p) => ({
      url: `${siteUrl}/products/${p.slug}`,
      lastModified: now,
    })),
  ];
}
