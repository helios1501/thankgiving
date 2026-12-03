import type { Metadata } from 'next';
import Link from 'next/link';
import React from 'react';
import { ProductCard } from '@/components/product/ProductCard';
import { getPublicStoreCatalog, slugifyCategory } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Bộ sưu tập mùa lễ | Merry & Gather',
  description:
    'Khám phá toàn bộ sản phẩm trang trí Giáng sinh, Thanksgiving, nến thơm và hộp quà tặng từ Merry & Gather.',
};

const DEFAULT_PAGE_SIZE = 8;

export default async function CollectionsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; page?: string; limit?: string }>;
}) {
  const params = await searchParams;
  const activeCategory = (params.category || 'all').trim().toLowerCase();
  const { products, categories } = await getPublicStoreCatalog();

  // Build category pills from Sheet/CSV categories + any new categories found in Sheet 1 products
  const categoryMap = new Map<string, string>();
  categories.forEach((c) => categoryMap.set(c.slug, c.name));
  products.forEach((p) => {
    const slug = slugifyCategory(p.category);
    if (slug && !categoryMap.has(slug)) {
      categoryMap.set(slug, p.category);
    }
  });

  const filtered =
    activeCategory === 'all'
      ? products
      : products.filter((p) => slugifyCategory(p.category) === activeCategory);

  const pageSize = Math.max(
    1,
    Math.min(48, Number(params.limit) || Number(process.env.PRODUCTS_PER_PAGE) || DEFAULT_PAGE_SIZE)
  );
  const totalItems = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.max(1, Math.min(totalPages, Number(params.page) || 1));
  const pagedProducts = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const buildHref = (cat: string, pageNum: number) => {
    const q = new URLSearchParams();
    if (cat && cat !== 'all') q.set('category', cat);
    if (pageNum > 1) q.set('page', String(pageNum));
    const qs = q.toString();
    return qs ? `/collections?${qs}` : '/collections';
  };

  return (
    <main id="main-content">
      <div className="container">
        <div className="page-banner">
          <p className="eyebrow">Holiday Collection</p>
          <h1 className="page-banner__title">Những món đồ nhỏ, cho mùa lễ đáng nhớ.</h1>
        </div>

        <div className="filter-pills" role="group" aria-label="Lọc theo danh mục">
          <Link
            href="/collections"
            className={`filter-pill${activeCategory === 'all' ? ' is-active' : ''}`}
          >
            Tất cả
          </Link>
          {[...categoryMap.entries()].map(([slug, label]) => (
            <Link
              key={slug}
              href={buildHref(slug, 1)}
              className={`filter-pill${activeCategory === slug ? ' is-active' : ''}`}
            >
              {label}
            </Link>
          ))}
        </div>

        {pagedProducts.length === 0 ? (
          <div className="empty-state-box" style={{ marginBottom: '4rem' }}>
            <p className="heading-serif" style={{ fontSize: '1.45rem' }}>
              Chưa có sản phẩm trong danh mục này.
            </p>
            <Link href="/collections" className="btn btn--outline" style={{ marginTop: '1.25rem' }}>
              Xem tất cả sản phẩm
            </Link>
          </div>
        ) : (
          <div className="product-grid" style={{ paddingBottom: '2.5rem' }}>
            {pagedProducts.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        )}

        <nav className="pagination-bar" aria-label="Phân trang sản phẩm">
          <p className="pagination-bar__info">
            Hiển thị {pagedProducts.length} / {totalItems} sản phẩm · Trang {currentPage}/{totalPages}
          </p>
          {totalPages > 1 && (
            <div className="pagination-bar__controls">
              <Link
                href={buildHref(activeCategory, Math.max(1, currentPage - 1))}
                className={`pagination__btn${currentPage <= 1 ? ' is-disabled' : ''}`}
                aria-disabled={currentPage <= 1}
              >
                ← Trước
              </Link>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                <Link
                  key={pageNum}
                  href={buildHref(activeCategory, pageNum)}
                  className={`pagination__btn${pageNum === currentPage ? ' is-active' : ''}`}
                  aria-current={pageNum === currentPage ? 'page' : undefined}
                >
                  {pageNum}
                </Link>
              ))}
              <Link
                href={buildHref(activeCategory, Math.min(totalPages, currentPage + 1))}
                className={`pagination__btn${currentPage >= totalPages ? ' is-disabled' : ''}`}
                aria-disabled={currentPage >= totalPages}
              >
                Sau →
              </Link>
            </div>
          )}
        </nav>
      </div>
    </main>
  );
}
