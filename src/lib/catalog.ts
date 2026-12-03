import { fetchProductsFromGoogleSheet } from './google-sheets';
import { fetchSiteContentAndCategories } from './sheet-content';
import { SITE_CONTENT } from '@/config/site-content';

export interface PublicProduct {
  record_id: string;
  slug: string;
  name: string;
  category: string;
  short_description: string;
  description: string;
  price_vnd: number;
  compare_at_price_vnd: number;
  sku: string;
  stock_quantity: number;
  is_featured: boolean;
  is_new: boolean;
  is_bestseller: boolean;
  badge: string;
  primary_image: string;
  gallery_images: string[];
  sort_order: number;
  variant_label: string;
  seo_title: string;
  seo_description: string;
}

export interface PublicCategory {
  record_id: string;
  slug: string;
  name: string;
  short_description: string;
  primary_image: string;
  sort_order: number;
}

export function slugifyCategory(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Builds the full storefront catalog from Google Sheets.
 *
 *   Sheet 1 (gid 0)          -> products
 *   Sheet 2 (gid 413818447)  -> bank / transfer info (see lib/sepay.ts)
 *   Sheet 3                 -> site content (key/value) + categories
 *
 * Products and site content come from published CSV endpoints, so no Google
 * API credentials are needed to read. Categories fall back to being derived
 * from the product list when the categories tab is not configured.
 */
export async function getPublicStoreCatalog(): Promise<{
  products: PublicProduct[];
  categories: PublicCategory[];
  content: Record<string, string>;
  source: 'google_sheet' | 'unavailable';
}> {
  const [sheetProducts, sheetContent] = await Promise.all([
    fetchProductsFromGoogleSheet(),
    fetchSiteContentAndCategories(),
  ]);

  const products = sheetProducts ?? [];
  const content: Record<string, string> = { ...SITE_CONTENT };
  // Any value coming from a Google Sheet tab overrides the in-code default.
  for (const [key, value] of Object.entries(sheetContent?.content ?? {})) {
    if (value !== undefined && value !== '') content[key] = value;
  }

  let categories: PublicCategory[] = (sheetContent?.categories ?? []).map((c, idx) => ({
    record_id: `sheet-cat-${idx + 1}`,
    slug: c.slug,
    name: c.name,
    short_description: c.short_description,
    primary_image: c.primary_image,
    sort_order: c.sort_order || 999,
  }));

  // Fallback: derive categories from the products themselves.
  if (categories.length === 0) {
    const seen = new Map<string, string>();
    for (const p of products) {
      const slug = slugifyCategory(p.category);
      if (slug && !seen.has(slug)) seen.set(slug, p.category);
    }
    categories = [...seen.entries()].map(([slug, name], idx) => ({
      record_id: `derived-cat-${idx + 1}`,
      slug,
      name,
      short_description: '',
      primary_image: products.find((p) => slugifyCategory(p.category) === slug)?.primary_image ?? '',
      sort_order: idx + 1,
    }));
  }

  categories.sort((a, b) => a.sort_order - b.sort_order);
  products.sort((a, b) => a.sort_order - b.sort_order);

  return {
    products,
    categories,
    content,
    source: products.length > 0 ? 'google_sheet' : 'unavailable',
  };
}
