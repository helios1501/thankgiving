import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import React from 'react';
import { ProductCard } from '@/components/product/ProductCard';
import { ProductDetailClient } from '@/components/product/ProductDetailClient';
import { getPublicStoreCatalog, slugifyCategory } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { products } = await getPublicStoreCatalog();
  const product = products.find((p) => p.slug === slug);
  if (!product) {
    return { title: 'Không tìm thấy sản phẩm | Merry & Gather' };
  }

  const siteUrl = (process.env.SITE_URL || 'https://merryandgather.vn').replace(/\/+$/, '');
  return {
    title: product.seo_title || `${product.name} | Merry & Gather`,
    description: product.seo_description || product.short_description,
    alternates: { canonical: `${siteUrl}/products/${product.slug}` },
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { products, content } = await getPublicStoreCatalog();
  const product = products.find((p) => p.slug === slug);

  if (!product) {
    notFound();
  }

  const catSlug = slugifyCategory(product.category);
  const collectionEyebrow =
    catSlug === 'giang-sinh'
      ? 'CHRISTMAS COLLECTION'
      : catSlug === 'thanksgiving'
      ? 'THANKSGIVING COLLECTION'
      : catSlug === 'qua-tang'
      ? 'GIFT COLLECTION'
      : 'SEASONAL SCENT COLLECTION';

  const others = products.filter((p) => p.slug !== product.slug);
  const relatedProducts = [...others, product].slice(0, 4);
  const siteUrl = (process.env.SITE_URL || 'https://merryandgather.vn').replace(/\/+$/, '');
  const gallery =
    product.gallery_images.length > 0 ? product.gallery_images : [product.primary_image];

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.sku,
    description: product.short_description,
    image: gallery.map((img) => `${siteUrl}${img}`),
    offers: {
      '@type': 'Offer',
      url: `${siteUrl}/products/${product.slug}`,
      priceCurrency: 'VND',
      price: String(product.price_vnd),
      availability:
        product.stock_quantity > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${siteUrl}/` },
      {
        '@type': 'ListItem',
        position: 2,
        name: product.category,
        item: `${siteUrl}/collections?category=${catSlug}`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: product.name,
        item: `${siteUrl}/products/${product.slug}`,
      },
    ],
  };

  return (
    <main id="main-content">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <div className="container">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <Link href="/">Trang chủ</Link>
          <span className="breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <Link href={`/collections?category=${catSlug}`}>{product.category}</Link>
          <span className="breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <span className="breadcrumb__current" aria-current="page">
            {product.name}
          </span>
        </nav>

        <ProductDetailClient
          product={product}
          collectionEyebrow={collectionEyebrow}
          shippingPolicy={
            content.shipping_policy ||
            'Giao hàng tiêu chuẩn dự kiến 2–4 ngày làm việc. Miễn phí vận chuyển cho đơn từ 800.000đ. Hỗ trợ đổi trả trong 7 ngày.'
          }
        />

        <section className="gift-callout" aria-label="Gói quà và thiệp viết tay miễn phí">
          <div>
            <h2 className="gift-callout__title">Một món quà, thêm một lời thương.</h2>
            <p className="gift-callout__sub">
              Thêm thiệp viết tay và gói quà miễn phí ở bước thanh toán. Chúng tôi sẽ chăm chút phần còn lại.
            </p>
          </div>
          <span className="gift-callout__tag">Dành tặng bằng cả tâm lòng</span>
        </section>

        <section style={{ paddingBottom: '4.5rem' }} aria-labelledby="related-heading">
          <div className="section-head">
            <div>
              <p className="eyebrow">Hoàn thiện góc nhỏ mùa lễ</p>
              <h2 className="heading-serif section-head__title" id="related-heading">
                Đi cùng nhau, đẹp hơn một chút
              </h2>
            </div>
            <Link href="/collections" className="inline-link">
              Khám phá thêm <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="product-grid">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.slug} product={rel} />
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
