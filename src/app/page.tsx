import type { Metadata } from 'next';
import Link from 'next/link';
import React from 'react';
import { NewsletterForm } from '@/components/home/NewsletterForm';
import { ProductCard } from '@/components/product/ProductCard';
import { getPublicStoreCatalog } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { content } = await getPublicStoreCatalog();
  const siteUrl = (process.env.SITE_URL || 'https://merryandgather.vn').replace(/\/+$/, '');
  return {
    title: content.home_seo_title || 'Merry & Gather — Trang trí nhà cửa & Quà tặng mùa lễ',
    description:
      content.home_seo_description ||
      'Sản phẩm trang trí Giáng sinh, bàn tiệc Thanksgiving, nến thơm và hộp quà tặng tinh tế.',
    alternates: { canonical: `${siteUrl}/` },
  };
}

export default async function HomePage() {
  const { products, content } = await getPublicStoreCatalog();
  const featured = products.filter((p) => p.is_featured).slice(0, 4);
  const displayProducts = featured.length > 0 ? featured : products.slice(0, 4);

  return (
    <main id="main-content">
      <section className="hero" aria-label="Giới thiệu bộ sưu tập mùa lễ">
        <div className="hero__content">
          <p className="eyebrow eyebrow--light">
            {content.hero_eyebrow || 'THE SEASON OF TOGETHERNESS'}
          </p>
          <h1 className="hero__title">
            {content.hero_title || 'Nhà thêm ấm,\nlễ thêm thương.'}
          </h1>
          <p className="hero__subtitle">
            {content.hero_subtitle ||
              'Từ bàn tiệc Thanksgiving đến góc nhỏ Giáng sinh, để mỗi khoảnh khắc sum vầy đều thật đặc biệt.'}
          </p>
          <Link href="/collections" className="btn btn--light hero__cta">
            <span>{content.hero_cta_text || 'Khám phá mùa lễ'}</span>
            <span aria-hidden="true">↗</span>
          </Link>
          <p className="hero__caption">
            {content.hero_micro_caption ||
              'ĐƯỢC CHỌN BẰNG SỰ TINH TẾ, TRAO BẰNG YÊU THƯƠNG.'}
          </p>
        </div>
        <div className="hero__media">
          <img
            className="hero__img"
            src={content.hero_image || '/assets/images/placeholders/hero-christmas-table.jpg'}
            alt="Bàn tiệc Giáng sinh ấm áp với nến và cây thông"
            width={1200}
            height={840}
          />
          <Link href="/collections" className="hero__floating-card">
            <p className="hero__floating-title">
              {content.hero_card_title || 'Holiday collection'}
            </p>
            <p className="hero__floating-sub">
              {content.hero_card_subtitle || 'Những điều đẹp đẽ đang chờ'}{' '}
              <span aria-hidden="true">↗</span>
            </p>
          </Link>
        </div>
      </section>

      <section className="trust-strip" aria-label="Cam kết dịch vụ">
        <div className="container trust-strip__grid">
          <div className="trust-strip__item">
            <span className="trust-strip__icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="3" y="8" width="18" height="4" />
                <path d="M12 8v13M5 12v9h14v-9" />
                <path d="M12 8c-1.8 0-4-1.2-4-2.8C8 3.9 9.5 3 10.6 3c1.1 0 1.4 1.6 1.4 5Zm0 0c1.8 0 4-1.2 4-2.8C16 3.9 14.5 3 13.4 3c-1.1 0-1.4 1.6-1.4 5Z" />
              </svg>
            </span>
            <div>
              <p className="trust-strip__title">Gói quà bằng cả tấm lòng</p>
              <p className="trust-strip__sub">Tặng kèm thiệp viết tay</p>
            </div>
          </div>
          <div className="trust-strip__item">
            <span className="trust-strip__icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M3 6h11v10H3zM14 9h4l3 3v4h-7V9Z" />
                <circle cx="7.5" cy="18" r="2" />
                <circle cx="17.5" cy="18" r="2" />
              </svg>
            </span>
            <div>
              <p className="trust-strip__title">Miễn phí giao hàng</p>
              <p className="trust-strip__sub">Cho đơn hàng từ 800.000đ</p>
            </div>
          </div>
          <div className="trust-strip__item">
            <span className="trust-strip__icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 3 5 6v6c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6l-7-3Z" />
                <path d="m9.5 12 1.8 1.8 3.5-3.6" />
              </svg>
            </span>
            <div>
              <p className="trust-strip__title">An tâm mùa lễ</p>
              <p className="trust-strip__sub">Đổi trả dễ dàng trong 7 ngày</p>
            </div>
          </div>
        </div>
      </section>

      <section className="home-section" aria-labelledby="collections-heading">
        <div className="container">
          <div className="section-head">
            <div>
              <p className="eyebrow">Mỗi mùa lễ, một niềm vui</p>
              <h2 className="heading-serif section-head__title" id="collections-heading">
                Dành cho những ngày bên nhau
              </h2>
            </div>
            <Link href="/collections" className="inline-link">
              Khám phá bộ sưu tập <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="collections-grid">
            <Link href="/collections?category=giang-sinh" className="collection-card">
              <div className="collection-card__media">
                <img
                  className="collection-card__img"
                  src="/assets/images/placeholders/hero-christmas-table.jpg"
                  alt="Một Giáng sinh thật ấm"
                  loading="lazy"
                  width={1200}
                  height={840}
                />
              </div>
              <h3 className="collection-card__title">Một Giáng sinh thật ấm</h3>
              <p className="collection-card__desc">
                Ánh nến, sắc xanh và những món quà nhiệm màu. <span aria-hidden="true">↗</span>
              </p>
            </Link>
            <Link href="/collections?category=thanksgiving" className="collection-card">
              <div className="collection-card__media">
                <img
                  className="collection-card__img"
                  src="/assets/images/placeholders/collection-thanksgiving.jpg"
                  alt="Thanksgiving · Mùa biết ơn"
                  loading="lazy"
                  width={1200}
                  height={840}
                />
              </div>
              <h3 className="collection-card__title">Thanksgiving · Mùa biết ơn</h3>
              <p className="collection-card__desc">
                Mang sắc thu và lòng biết ơn đến bàn tiệc của bạn.{' '}
                <span aria-hidden="true">↗</span>
              </p>
            </Link>
          </div>
        </div>
      </section>

      <section className="home-section" style={{ paddingTop: 0 }} aria-labelledby="featured-heading">
        <div className="container">
          <div className="section-head">
            <div>
              <p className="eyebrow">Được yêu thích nhất</p>
              <h2 className="heading-serif section-head__title" id="featured-heading">
                Những món nhỏ, niềm vui lớn
              </h2>
            </div>
            <Link href="/collections" className="inline-link">
              Xem tất cả sản phẩm <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="product-grid">
            {displayProducts.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
        </div>
      </section>

      <section className="story-band" id="brand-story" aria-labelledby="story-heading">
        <div className="story-band__grid">
          <div className="story-band__media">
            <img
              className="story-band__img"
              src={content.story_image || '/assets/images/placeholders/collection-thanksgiving.jpg'}
              alt="Khoảnh khắc sum vầy bên bàn tiệc mùa lễ"
              loading="lazy"
              width={1200}
              height={840}
            />
          </div>
          <div className="story-band__content">
            <p className="eyebrow">{content.story_eyebrow || 'GATHER MOMENTS, GIVE THANKS'}</p>
            <h2 className="heading-serif story-band__title" id="story-heading">
              {content.story_title || 'Điều đẹp nhất của mùa lễ? Là được ở bên nhau.'}
            </h2>
            <p className="story-band__body">
              {content.story_body ||
                'Chúng tôi tin rằng một mái nhà ấm áp bắt đầu từ những điều nhỏ bé. Mỗi món đồ được lựa chọn để lưu giữ thật nhiều khoảnh khắc, không chỉ một mùa lễ.'}
            </p>
            <Link href="/collections" className="inline-link story-band__cta">
              {content.story_cta_text || 'Câu chuyện Merry & Gather'}{' '}
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="newsletter-section" id="newsletter-section" aria-labelledby="newsletter-heading">
        <div className="container newsletter-grid">
          <div>
            <h2 className="heading-serif newsletter__title" id="newsletter-heading">
              Một chút cảm hứng, gửi đến bạn.
            </h2>
            <p className="newsletter__sub">
              Nhận ý tưởng trang trí và ưu đãi 10% cho đơn hàng đầu tiên.
            </p>
          </div>
          <NewsletterForm />
        </div>
      </section>
    </main>
  );
}
