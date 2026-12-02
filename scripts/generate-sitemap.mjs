import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './lib/csv.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const csvPath = process.env.DATA_FILE_PATH
  ? path.resolve(rootDir, process.env.DATA_FILE_PATH)
  : path.join(rootDir, 'data', 'store_data_all_in_one.csv');
const webDir = path.join(rootDir, 'apps', 'web');
const siteUrl = (process.env.SITE_URL || 'https://merryandgather.vn').replace(/\/+$/, '');

async function main() {
  const raw = await fs.readFile(csvPath, 'utf8');
  const { rows } = parseCsv(raw);
  const products = rows.filter((r) => r.record_type === 'product' && r.status === 'active');

  const urls = [
    `${siteUrl}/`,
    `${siteUrl}/collections/`,
    ...products.map((p) => `${siteUrl}/products/${p.slug}/`),
  ];

  const today = new Date().toISOString().slice(0, 10);
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (loc) => `  <url>
    <loc>${loc}</loc>
    <lastmod>${today}</lastmod>
  </url>`
  )
  .join('\n')}
</urlset>
`;

  const robotsTxt = `User-agent: *
Allow: /
Disallow: /cart/
Disallow: /checkout/
Disallow: /payment/

Sitemap: ${siteUrl}/sitemap.xml
`;

  await fs.writeFile(path.join(webDir, 'sitemap.xml'), sitemapXml, 'utf8');
  await fs.writeFile(path.join(webDir, 'robots.txt'), robotsTxt, 'utf8');
  console.log(`Generated sitemap.xml (${urls.length} URLs) and robots.txt.`);
}

main().catch((err) => {
  console.error('[FATAL] Sitemap generation failed:', err);
  process.exitCode = 1;
});
