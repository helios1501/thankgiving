import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, validateStoreCsv } from './lib/csv.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const csvPath = process.env.DATA_FILE_PATH
  ? path.resolve(rootDir, process.env.DATA_FILE_PATH)
  : path.join(rootDir, 'data', 'store_data_all_in_one.csv');
const webDir = path.join(rootDir, 'apps', 'web');
const siteUrl = (process.env.SITE_URL || 'https://merryandgather.vn').replace(/\/+$/, '');
const apiBaseUrl = (process.env.PUBLIC_API_BASE_URL || '/api/v1').replace(/\/+$/, '');

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatVnd(amount) {
  const num = Number(amount) || 0;
  return `${num.toLocaleString('vi-VN')}đ`;
}

function slugifyCategory(name) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const ICONS = {
  search: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`,
  user: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>`,
  bag: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M6 7h12l1 13H5L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>`,
  menu: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`,
  heart: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 20.5s-7.5-4.8-9.3-9.3A5.3 5.3 0 0 1 12 6.7a5.3 5.3 0 0 1 9.3 4.5c-1.8 4.5-9.3 9.3-9.3 9.3Z"/></svg>`,
  gift: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="3" y="8" width="18" height="4"/><path d="M12 8v13M5 12v9h14v-9"/><path d="M12 8c-1.8 0-4-1.2-4-2.8C8 3.9 9.5 3 10.6 3c1.1 0 1.4 1.6 1.4 5Zm0 0c1.8 0 4-1.2 4-2.8C16 3.9 14.5 3 13.4 3c-1.1 0-1.4 1.6-1.4 5Z"/></svg>`,
  truck: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7V9Z"/><circle cx="7.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/></svg>`,
  shield: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 3 5 6v6c0 4.5 3 7.8 7 9 4-1.2 7-4.5 7-9V6l-7-3Z"/><path d="m9.5 12 1.8 1.8 3.5-3.6"/></svg>`,
};

function renderHead({ title, description, canonicalPath, jsonLd = [] }) {
  const canonical = `${siteUrl}${canonicalPath}`;
  const ldScripts = jsonLd
    .map(
      (obj) =>
        `<script type="application/ld+json">${JSON.stringify(obj)}</script>`
    )
    .join('\n  ');

  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="mg-api-base" content="${escapeHtml(apiBaseUrl)}">
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600&family=Cormorant+Garamond:wght@400;500;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/css/tokens.css">
  <link rel="stylesheet" href="/assets/css/base.css">
  <link rel="stylesheet" href="/assets/css/layout.css">
  <link rel="stylesheet" href="/assets/css/components.css">
  <link rel="stylesheet" href="/assets/css/pages.css">
  ${ldScripts}
</head>`;
}

function renderHeader(content, activeNav = '') {
  const navItems = [
    { key: 'giang-sinh', label: 'Giáng sinh', href: '/collections/?category=giang-sinh' },
    { key: 'thanksgiving', label: 'Thanksgiving', href: '/collections/?category=thanksgiving' },
    { key: 'qua-tang', label: 'Quà tặng', href: '/collections/?category=qua-tang' },
    { key: 'story', label: 'Câu chuyện', href: '/#brand-story' },
  ];

  return `
  <a class="skip-link" href="#main-content">Chuyển đến nội dung chính</a>
  <div class="announcement-bar">${escapeHtml(content.announcement_text)}</div>
  <header class="site-header">
    <div class="container site-header__inner">
      <button type="button" class="icon-btn mobile-menu-btn" id="mobile-menu-toggle" aria-label="Mở menu điều hướng" aria-expanded="false" aria-controls="mobile-nav-panel">
        ${ICONS.menu}
      </button>
      <a href="/" class="brand-lockup" aria-label="${escapeHtml(content.brand_name)}">
        <span class="brand-lockup__name">${escapeHtml(content.brand_name)}</span>
        <span class="brand-lockup__tagline">${escapeHtml(content.brand_tagline)}</span>
      </a>
      <nav class="site-nav" aria-label="Điều hướng chính">
        ${navItems
          .map(
            (item) =>
              `<a class="site-nav__link" href="${item.href}"${
                activeNav === item.key ? ' aria-current="page"' : ''
              }>${escapeHtml(item.label)}</a>`
          )
          .join('')}
      </nav>
      <div class="header-actions">
        <button type="button" class="icon-btn" data-open-search aria-label="Tìm kiếm sản phẩm">${ICONS.search}</button>
        <a href="/cart/" class="icon-btn" aria-label="Xem giỏ hàng">${ICONS.user}</a>
        <button type="button" class="icon-btn" data-open-cart aria-label="Mở giỏ hàng">
          ${ICONS.bag}
          <span class="cart-trigger__count" data-cart-count>0</span>
        </button>
      </div>
    </div>
    <div class="mobile-nav-panel" id="mobile-nav-panel">
      <ul class="mobile-nav-panel__list">
        ${navItems
          .map(
            (item) =>
              `<li><a class="mobile-nav-panel__link" href="${item.href}">${escapeHtml(item.label)}</a></li>`
          )
          .join('')}
      </ul>
    </div>
  </header>`;
}

function renderOverlays() {
  return `
  <div class="overlay-backdrop" id="overlay-backdrop" aria-hidden="true"></div>
  <aside class="cart-drawer" id="cart-drawer" aria-label="Giỏ quà của bạn" aria-hidden="true">
    <div class="cart-drawer__header">
      <h2 class="cart-drawer__title">Giỏ quà của bạn</h2>
      <button type="button" class="icon-btn" data-close-cart aria-label="Đóng giỏ hàng">✕</button>
    </div>
    <div class="cart-drawer__body" id="cart-drawer-body"></div>
    <div class="cart-drawer__footer">
      <p class="cart-drawer__shipping-note" id="cart-drawer-shipping-note"></p>
      <div class="cart-drawer__subtotal">
        <span>Tạm tính</span>
        <span class="cart-drawer__subtotal-val" id="cart-drawer-subtotal">0đ</span>
      </div>
      <div class="cart-drawer__actions">
        <a href="/checkout/" class="btn btn--primary btn--full" id="cart-drawer-checkout">Thanh toán ↗</a>
        <a href="/cart/" class="btn btn--outline btn--full">Xem chi tiết giỏ hàng</a>
      </div>
    </div>
  </aside>
  <div class="search-modal" id="search-modal" aria-label="Tìm kiếm sản phẩm" aria-hidden="true">
    <div class="container">
      <div class="search-modal__bar">
        <label for="search-modal-input" class="sr-only">Tìm sản phẩm</label>
        <input id="search-modal-input" class="search-modal__input" type="search" placeholder="Tìm vòng nguyệt quế, nến thơm, hộp quà...">
        <button type="button" class="icon-btn" data-close-search aria-label="Đóng tìm kiếm">✕</button>
      </div>
      <div class="search-modal__results" id="search-modal-results"></div>
    </div>
  </div>
  <div class="toast" id="mg-toast" role="status" aria-live="polite"></div>`;
}

function renderFooter(content, compact = false) {
  if (compact) {
    return `
    <footer class="site-footer site-footer--compact">
      <div class="container">
        <div class="site-footer__compact-grid">
          <div>
            <p class="site-footer__brand">${escapeHtml(content.brand_name)}</p>
            <p class="site-footer__desc">${escapeHtml(content.footer_description)}</p>
            <p class="site-footer__copyright-standalone">© 2025 Merry &amp; Gather</p>
          </div>
          <div class="site-footer__compact-meta">
            <p>Cần giúp đỡ? <a href="mailto:${escapeHtml(content.contact_email)}">${escapeHtml(content.contact_email)}</a></p>
            <p class="site-footer__compact-sub">Bảo mật thông tin · Giao hàng tận tâm · Đổi trả trong 7 ngày</p>
          </div>
        </div>
      </div>
    </footer>`;
  }

  return `
  <footer class="site-footer">
    <div class="container">
      <div class="site-footer__grid">
        <div>
          <p class="site-footer__brand">${escapeHtml(content.brand_name)}</p>
          <p class="site-footer__desc">${escapeHtml(content.footer_description)}</p>
        </div>
        <div>
          <h3 class="site-footer__heading">Khám phá</h3>
          <ul class="site-footer__links">
            <li><a href="/collections/?category=giang-sinh">Giáng sinh</a></li>
            <li><a href="/collections/?category=thanksgiving">Thanksgiving</a></li>
            <li><a href="/collections/?category=qua-tang">Quà tặng &amp; thiệp</a></li>
          </ul>
        </div>
        <div>
          <h3 class="site-footer__heading">Chăm sóc khách hàng</h3>
          <ul class="site-footer__links">
            <li><a href="/products/vong-nguyet-que-evergreen/#shipping-accordion">Giao hàng &amp; đổi trả</a></li>
            <li><a href="/checkout/">Hướng dẫn mua hàng</a></li>
            <li><a href="mailto:${escapeHtml(content.contact_email)}">Liên hệ với chúng tôi</a></li>
          </ul>
        </div>
        <div>
          <h3 class="site-footer__heading">Giữ kết nối</h3>
          <ul class="site-footer__links">
            <li><a href="#newsletter-section">Instagram ↗</a></li>
            <li><a href="#newsletter-section">Pinterest ↗</a></li>
            <li><a href="mailto:${escapeHtml(content.contact_email)}">${escapeHtml(content.contact_email)}</a></li>
          </ul>
        </div>
      </div>
      <div class="site-footer__bottom">
        <p>© 2025 Merry &amp; Gather. Mỗi mùa lễ, một câu chuyện.</p>
        <div class="site-footer__legal">
          <a href="/checkout/">Quyền riêng tư</a>
          <span>·</span>
          <a href="/checkout/">Điều khoản</a>
        </div>
      </div>
    </div>
  </footer>`;
}

function renderProductCard(product, extraAttrs = '') {
  const compareHtml =
    product.compare_at_price_vnd > product.price_vnd
      ? `<span class="product-card__compare">${formatVnd(product.compare_at_price_vnd)}</span>`
      : '';
  const badgeHtml = product.badge
    ? `<span class="product-card__badge">${escapeHtml(product.badge)}</span>`
    : '';

  return `
  <article class="product-card" ${extraAttrs}>
    <div class="product-card__media">
      <a href="/products/${escapeHtml(product.slug)}/">
        <img class="product-card__img" src="${escapeHtml(product.primary_image)}" alt="${escapeHtml(product.name)}" loading="lazy" width="600" height="600">
      </a>
      ${badgeHtml}
      <button type="button" class="product-card__wishlist" data-wishlist-slug="${escapeHtml(product.slug)}" aria-label="Lưu ${escapeHtml(product.name)} vào yêu thích" aria-pressed="false">
        ${ICONS.heart}
      </button>
    </div>
    <p class="product-card__category">${escapeHtml(product.category)}</p>
    <h3 class="product-card__title"><a href="/products/${escapeHtml(product.slug)}/">${escapeHtml(product.name)}</a></h3>
    <div class="product-card__footer">
      <div>
        <span class="product-card__price">${formatVnd(product.price_vnd)}</span>
        ${compareHtml}
      </div>
      <button type="button" class="product-card__quick-add" data-quick-add="${escapeHtml(product.slug)}" aria-label="Thêm ${escapeHtml(product.name)} vào giỏ hàng">+</button>
    </div>
  </article>`;
}

function buildHomeHtml({ content, products }) {
  const featured = products.filter((p) => p.is_featured).slice(0, 4);
  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    name: 'Merry & Gather',
    url: siteUrl,
    email: content.contact_email,
    description: content.home_seo_description,
  };

  return `<!DOCTYPE html>
<html lang="vi">
${renderHead({
  title: content.home_seo_title,
  description: content.home_seo_description,
  canonicalPath: '/',
  jsonLd: [orgJsonLd],
})}
<body>
  ${renderHeader(content)}
  <main id="main-content">
    <section class="hero" aria-label="Giới thiệu bộ sưu tập mùa lễ">
      <div class="hero__content">
        <p class="eyebrow eyebrow--light">${escapeHtml(content.hero_eyebrow)}</p>
        <h1 class="hero__title">${escapeHtml(content.hero_title)}</h1>
        <p class="hero__subtitle">${escapeHtml(content.hero_subtitle)}</p>
        <a href="/collections/" class="btn btn--light hero__cta">
          <span>${escapeHtml(content.hero_cta_text)}</span>
          <span aria-hidden="true">↗</span>
        </a>
        <p class="hero__caption">${escapeHtml(content.hero_micro_caption)}</p>
      </div>
      <div class="hero__media">
        <img class="hero__img" src="${escapeHtml(content.hero_image)}" alt="Bàn tiệc Giáng sinh ấm áp với nến và cây thông" width="1200" height="840">
        <a href="/collections/" class="hero__floating-card">
          <p class="hero__floating-title">${escapeHtml(content.hero_card_title)}</p>
          <p class="hero__floating-sub">${escapeHtml(content.hero_card_subtitle)} <span aria-hidden="true">↗</span></p>
        </a>
      </div>
    </section>

    <section class="trust-strip" aria-label="Cam kết dịch vụ">
      <div class="container trust-strip__grid">
        <div class="trust-strip__item">
          <span class="trust-strip__icon">${ICONS.gift}</span>
          <div>
            <p class="trust-strip__title">Gói quà bằng cả tấm lòng</p>
            <p class="trust-strip__sub">Tặng kèm thiệp viết tay</p>
          </div>
        </div>
        <div class="trust-strip__item">
          <span class="trust-strip__icon">${ICONS.truck}</span>
          <div>
            <p class="trust-strip__title">Miễn phí giao hàng</p>
            <p class="trust-strip__sub">Cho đơn hàng từ 800.000đ</p>
          </div>
        </div>
        <div class="trust-strip__item">
          <span class="trust-strip__icon">${ICONS.shield}</span>
          <div>
            <p class="trust-strip__title">An tâm mùa lễ</p>
            <p class="trust-strip__sub">Đổi trả dễ dàng trong 7 ngày</p>
          </div>
        </div>
      </div>
    </section>

    <section class="home-section" aria-labelledby="collections-heading">
      <div class="container">
        <div class="section-head">
          <div>
            <p class="eyebrow">Mỗi mùa lễ, một niềm vui</p>
            <h2 class="heading-serif section-head__title" id="collections-heading">Dành cho những ngày bên nhau</h2>
          </div>
          <a href="/collections/" class="inline-link">Khám phá bộ sưu tập <span aria-hidden="true">↗</span></a>
        </div>
        <div class="collections-grid">
          <a href="/collections/?category=giang-sinh" class="collection-card">
            <div class="collection-card__media">
              <img class="collection-card__img" src="/assets/images/placeholders/hero-christmas-table.svg" alt="Một Giáng sinh thật ấm" loading="lazy" width="1200" height="840">
            </div>
            <h3 class="collection-card__title">Một Giáng sinh thật ấm</h3>
            <p class="collection-card__desc">Ánh nến, sắc xanh và những món quà nhiệm màu. <span aria-hidden="true">↗</span></p>
          </a>
          <a href="/collections/?category=thanksgiving" class="collection-card">
            <div class="collection-card__media">
              <img class="collection-card__img" src="/assets/images/placeholders/collection-thanksgiving.svg" alt="Thanksgiving · Mùa biết ơn" loading="lazy" width="1200" height="840">
            </div>
            <h3 class="collection-card__title">Thanksgiving · Mùa biết ơn</h3>
            <p class="collection-card__desc">Mang sắc thu và lòng biết ơn đến bàn tiệc của bạn. <span aria-hidden="true">↗</span></p>
          </a>
        </div>
      </div>
    </section>

    <section class="home-section" style="padding-top:0;" aria-labelledby="featured-heading">
      <div class="container">
        <div class="section-head">
          <div>
            <p class="eyebrow">Được yêu thích nhất</p>
            <h2 class="heading-serif section-head__title" id="featured-heading">Những món nhỏ, niềm vui lớn</h2>
          </div>
          <a href="/collections/" class="inline-link">Xem tất cả sản phẩm <span aria-hidden="true">↗</span></a>
        </div>
        <div class="product-grid">
          ${featured.map((p) => renderProductCard(p)).join('')}
        </div>
      </div>
    </section>

    <section class="story-band" id="brand-story" aria-labelledby="story-heading">
      <div class="story-band__grid">
        <div class="story-band__media">
          <img class="story-band__img" src="${escapeHtml(content.story_image)}" alt="Khoảnh khắc sum vầy bên bàn tiệc mùa lễ" loading="lazy" width="1200" height="840">
        </div>
        <div class="story-band__content">
          <p class="eyebrow">${escapeHtml(content.story_eyebrow)}</p>
          <h2 class="heading-serif story-band__title" id="story-heading">${escapeHtml(content.story_title)}</h2>
          <p class="story-band__body">${escapeHtml(content.story_body)}</p>
          <a href="/collections/" class="inline-link story-band__cta">${escapeHtml(content.story_cta_text)} <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </section>

    <section class="newsletter-section" id="newsletter-section" aria-labelledby="newsletter-heading">
      <div class="container newsletter-grid">
        <div>
          <h2 class="heading-serif newsletter__title" id="newsletter-heading">Một chút cảm hứng, gửi đến bạn.</h2>
          <p class="newsletter__sub">Nhận ý tưởng trang trí và ưu đãi 10% cho đơn hàng đầu tiên.</p>
        </div>
        <div>
          <form class="newsletter__form" id="newsletter-form">
            <label for="newsletter-email" class="sr-only">Địa chỉ email của bạn</label>
            <input id="newsletter-email" class="newsletter__input" type="email" required placeholder="Địa chỉ email của bạn">
            <button type="submit" class="btn btn--primary">Đăng ký <span aria-hidden="true">↗</span></button>
          </form>
          <p class="newsletter__consent" id="newsletter-message">Đăng ký đồng nghĩa với việc bạn đồng ý chính sách bảo mật.</p>
        </div>
      </div>
    </section>
  </main>
  ${renderFooter(content)}
  ${renderOverlays()}
  <script type="module" src="/assets/js/main.js"></script>
</body>
</html>`;
}

function buildProductDetailHtml({ product, relatedProducts, content }) {
  const catSlug = slugifyCategory(product.category);
  const collectionEyebrow =
    catSlug === 'giang-sinh'
      ? 'CHRISTMAS COLLECTION'
      : catSlug === 'thanksgiving'
      ? 'THANKSGIVING COLLECTION'
      : catSlug === 'qua-tang'
      ? 'GIFT COLLECTION'
      : 'SEASONAL SCENT COLLECTION';

  const gallery = product.gallery_images.length > 0 ? product.gallery_images : [product.primary_image];
  const inStock = product.stock_quantity > 0;
  const compareHtml =
    product.compare_at_price_vnd > product.price_vnd
      ? `<span class="pdp-compare">${formatVnd(product.compare_at_price_vnd)}</span>`
      : '';

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    sku: product.sku,
    description: product.short_description,
    image: gallery.map((img) => `${siteUrl}${img}`),
    offers: {
      '@type': 'Offer',
      url: `${siteUrl}/products/${product.slug}/`,
      priceCurrency: 'VND',
      price: String(product.price_vnd),
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    },
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${siteUrl}/` },
      { '@type': 'ListItem', position: 2, name: product.category, item: `${siteUrl}/collections/?category=${catSlug}` },
      { '@type': 'ListItem', position: 3, name: product.name, item: `${siteUrl}/products/${product.slug}/` },
    ],
  };

  return `<!DOCTYPE html>
<html lang="vi">
${renderHead({
  title: product.seo_title || `${product.name} | Merry & Gather`,
  description: product.seo_description || product.short_description,
  canonicalPath: `/products/${product.slug}/`,
  jsonLd: [productJsonLd, breadcrumbJsonLd],
})}
<body>
  ${renderHeader(content, catSlug)}
  <main id="main-content">
    <div class="container">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="/">Trang chủ</a>
        <span class="breadcrumb__sep" aria-hidden="true">/</span>
        <a href="/collections/?category=${catSlug}">${escapeHtml(product.category)}</a>
        <span class="breadcrumb__sep" aria-hidden="true">/</span>
        <span class="breadcrumb__current" aria-current="page">${escapeHtml(product.name)}</span>
      </nav>

      <section class="pdp-grid" aria-label="Chi tiết sản phẩm">
        <div>
          <div class="pdp-gallery__main">
            <img id="pdp-main-image" src="${escapeHtml(gallery[0])}" alt="${escapeHtml(product.name)}" width="900" height="900">
            <span class="pdp-gallery__badge">ĐƯỢC YÊU THÍCH</span>
          </div>
          <div class="pdp-gallery__thumbs" role="group" aria-label="Hình ảnh thu nhỏ của sản phẩm">
            ${gallery
              .map(
                (img, idx) => `
              <button type="button" class="pdp-thumb${idx === 0 ? ' is-active' : ''}" data-pdp-thumb="${escapeHtml(img)}" data-pdp-alt="${escapeHtml(product.name)} - góc ${idx + 1}" aria-pressed="${idx === 0 ? 'true' : 'false'}" aria-label="Xem ảnh ${idx + 1}">
                <img src="${escapeHtml(img)}" alt="${escapeHtml(product.name)} thu nhỏ ${idx + 1}" width="82" height="82">
              </button>`
              )
              .join('')}
          </div>
          <p class="pdp-gallery__caption">Hình ảnh mang tính gợi ý phối trang trí.</p>
        </div>

        <div>
          <p class="eyebrow">${collectionEyebrow}</p>
          <h1 class="pdp-info__title">${escapeHtml(product.name)}</h1>
          <div class="pdp-rating">
            <span class="pdp-rating__stars" aria-label="Đánh giá 4.9 trên 5 sao">★★★★★</span>
            <span>4.9 · 48 đánh giá</span>
          </div>
          <div class="pdp-price-row">
            <span class="pdp-price">${formatVnd(product.price_vnd)}</span>
            ${compareHtml}
          </div>
          <p class="pdp-short-desc">${escapeHtml(product.short_description)}</p>

          <div class="pdp-variant">
            <span class="pdp-variant__label">Kích thước</span>
            <span class="pdp-variant__chip">${escapeHtml(product.variant_label || 'Tiêu chuẩn')}</span>
          </div>

          <p class="pdp-stock">
            <span class="pdp-stock__dot${inStock ? '' : ' pdp-stock__dot--out'}" aria-hidden="true"></span>
            <span>${inStock ? 'Còn hàng · Sẵn sàng gửi yêu thương' : 'Tạm hết hàng'}</span>
          </p>

          <div class="pdp-actions">
            <div class="qty-stepper" aria-label="Chọn số lượng">
              <button type="button" class="qty-stepper__btn" id="pdp-qty-dec" aria-label="Giảm số lượng">−</button>
              <span class="qty-stepper__value" id="pdp-qty-value">1</span>
              <button type="button" class="qty-stepper__btn" id="pdp-qty-inc" aria-label="Tăng số lượng">+</button>
            </div>
            <button type="button" class="btn btn--primary" id="pdp-add-to-cart" data-product-slug="${escapeHtml(product.slug)}" data-max-stock="${product.stock_quantity}"${inStock ? '' : ' disabled'}>
              <span>Thêm vào giỏ hàng</span>
              <span aria-hidden="true">↗</span>
            </button>
          </div>
          <p class="pdp-trust">✓ Gói quà miễn phí · Đổi trả trong 7 ngày</p>

          <div class="pdp-accordions">
            <div class="accordion-item">
              <button type="button" class="accordion-trigger" data-accordion-trigger aria-expanded="true" aria-controls="pdp-details-panel">
                <span>Chi tiết sản phẩm</span>
                <span data-accordion-symbol aria-hidden="true">−</span>
              </button>
              <div class="accordion-panel" id="pdp-details-panel">
                <p>${escapeHtml(product.description)}</p>
              </div>
            </div>
            <div class="accordion-item" id="shipping-accordion">
              <button type="button" class="accordion-trigger" data-accordion-trigger aria-expanded="false" aria-controls="pdp-shipping-panel">
                <span>Giao hàng &amp; đổi trả</span>
                <span data-accordion-symbol aria-hidden="true">+</span>
              </button>
              <div class="accordion-panel" id="pdp-shipping-panel" hidden>
                <p>${escapeHtml(content.shipping_policy)}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="gift-callout" aria-label="Gói quà và thiệp viết tay miễn phí">
        <div>
          <h2 class="gift-callout__title">Một món quà, thêm một lời thương.</h2>
          <p class="gift-callout__sub">Thêm thiệp viết tay và gói quà miễn phí ở bước thanh toán. Chúng tôi sẽ chăm chút phần còn lại.</p>
        </div>
        <span class="gift-callout__tag">Dành tặng bằng cả tâm lòng</span>
      </section>

      <section style="padding-bottom:4.5rem;" aria-labelledby="related-heading">
        <div class="section-head">
          <div>
            <p class="eyebrow">Hoàn thiện góc nhỏ mùa lễ</p>
            <h2 class="heading-serif section-head__title" id="related-heading">Đi cùng nhau, đẹp hơn một chút</h2>
          </div>
          <a href="/collections/" class="inline-link">Khám phá thêm <span aria-hidden="true">↗</span></a>
        </div>
        <div class="product-grid">
          ${relatedProducts.map((p) => renderProductCard(p)).join('')}
        </div>
      </section>
    </div>
  </main>
  ${renderFooter(content)}
  ${renderOverlays()}
  <script type="module" src="/assets/js/main.js"></script>
  <script type="module" src="/assets/js/product-detail.js"></script>
</body>
</html>`;
}

function buildCheckoutHtml({ content }) {
  return `<!DOCTYPE html>
<html lang="vi">
${renderHead({
  title: 'Hoàn tất món quà của bạn | Merry & Gather',
  description: 'Thông tin giao hàng, lời nhắn thiệp viết tay miễn phí và phương thức thanh toán tại Merry & Gather.',
  canonicalPath: '/checkout/',
})}
<body>
  ${renderHeader(content)}
  <main id="main-content">
    <div class="container">
      <div class="checkout-hero">
        <p class="eyebrow">Hoàn tất món quà của bạn</p>
        <h1 class="checkout-hero__title">Một chút nữa, mùa lễ sẽ đến nhà.</h1>
        <div class="checkout-stepper-bar">
          <nav class="checkout-stepper" aria-label="Tiến trình đặt hàng">
            <a href="/cart/">Giỏ hàng</a>
            <span aria-hidden="true">/</span>
            <span class="checkout-stepper__active">Thông tin &amp; thanh toán</span>
            <span aria-hidden="true">/</span>
            <span>Hoàn tất</span>
          </nav>
          <span>✓ Thanh toán an toàn &amp; bảo mật</span>
        </div>
      </div>

      <form class="checkout-grid" id="checkout-form" novalidate>
        <div>
          <section class="checkout-section" aria-labelledby="step-contact">
            <div class="checkout-section__head">
              <h2 class="checkout-section__title" id="step-contact">
                <span class="checkout-section__num">01</span>
                <span>Thông tin liên hệ</span>
              </h2>
              <span class="checkout-section__note">Đặt hàng nhanh không cần tài khoản</span>
            </div>
            <div class="form-field">
              <label class="form-label" for="checkout-email">Email *</label>
              <input class="form-input" id="checkout-email" name="email" type="email" autocomplete="email" required placeholder="ban@email.com">
              <span class="form-error" id="checkout-email-error" aria-live="polite"></span>
            </div>
          </section>

          <section class="checkout-section" aria-labelledby="step-shipping">
            <div class="checkout-section__head">
              <h2 class="checkout-section__title" id="step-shipping">
                <span class="checkout-section__num">02</span>
                <span>Địa chỉ nhận hàng</span>
              </h2>
            </div>
            <div class="form-grid">
              <div class="form-field">
                <label class="form-label" for="checkout-name">Họ và tên *</label>
                <input class="form-input" id="checkout-name" name="customer_name" type="text" autocomplete="name" required placeholder="Tên người nhận">
                <span class="form-error" id="checkout-name-error" aria-live="polite"></span>
              </div>
              <div class="form-field">
                <label class="form-label" for="checkout-phone">Số điện thoại *</label>
                <input class="form-input" id="checkout-phone" name="customer_phone" type="tel" autocomplete="tel" required placeholder="Số điện thoại liên hệ">
                <span class="form-error" id="checkout-phone-error" aria-live="polite"></span>
              </div>
              <div class="form-field">
                <label class="form-label" for="checkout-province">Tỉnh / Thành phố *</label>
                <select class="form-select" id="checkout-province" name="province" required>
                  <option value="">Chọn tỉnh / thành phố</option>
                  <option value="TP. Hồ Chí Minh">TP. Hồ Chí Minh</option>
                  <option value="Hà Nội">Hà Nội</option>
                  <option value="Đà Nẵng">Đà Nẵng</option>
                  <option value="Tỉnh/Thành khác">Tỉnh/Thành khác</option>
                </select>
                <span class="form-error" id="checkout-province-error" aria-live="polite"></span>
              </div>
              <div class="form-field">
                <label class="form-label" for="checkout-ward">Phường / Xã *</label>
                <select class="form-select" id="checkout-ward" name="ward" required>
                  <option value="">Chọn phường / xã</option>
                </select>
                <span class="form-error" id="checkout-ward-error" aria-live="polite"></span>
              </div>
              <div class="form-field form-field--full">
                <label class="form-label" for="checkout-address">Địa chỉ cụ thể *</label>
                <input class="form-input" id="checkout-address" name="address" type="text" autocomplete="street-address" required placeholder="Số nhà, tên đường, tòa nhà...">
                <span class="form-error" id="checkout-address-error" aria-live="polite"></span>
              </div>
            </div>
          </section>

          <section class="checkout-section" aria-labelledby="step-delivery">
            <div class="checkout-section__head">
              <h2 class="checkout-section__title" id="step-delivery">
                <span class="checkout-section__num">03</span>
                <span>Phương thức giao hàng</span>
              </h2>
            </div>
            <div class="radio-stack">
              <label class="radio-card is-selected">
                <span class="radio-card__left">
                  <input class="radio-card__input" type="radio" name="shipping_method" value="STANDARD" checked>
                  <span>
                    <span class="radio-card__title">Giao hàng tiêu chuẩn</span>
                    <span class="radio-card__desc" style="display:block;">Dự kiến 2–4 ngày làm việc kể từ khi xác nhận đơn</span>
                  </span>
                </span>
                <span class="radio-card__price" id="shipping-method-price">30.000đ</span>
              </label>
            </div>
          </section>

          <section class="checkout-section" aria-labelledby="step-payment">
            <div class="checkout-section__head">
              <h2 class="checkout-section__title" id="step-payment">
                <span class="checkout-section__num">04</span>
                <span>Phương thức thanh toán</span>
              </h2>
            </div>
            <div class="radio-stack">
              <label class="radio-card is-selected" data-payment-card>
                <span class="radio-card__left">
                  <input class="radio-card__input" type="radio" name="payment_method" value="COD" checked>
                  <span>
                    <span class="radio-card__title">Thanh toán khi nhận hàng (COD)</span>
                    <span class="radio-card__desc" style="display:block;">Kiểm tra hàng trước khi thanh toán cho đơn vị vận chuyển.</span>
                  </span>
                </span>
              </label>
              <label class="radio-card" data-payment-card>
                <span class="radio-card__left">
                  <input class="radio-card__input" type="radio" name="payment_method" value="SEPAY">
                  <span>
                    <span class="radio-card__title">Chuyển khoản ngân hàng (QR SePay)</span>
                    <span class="radio-card__desc" style="display:block;">Quét mã QR theo từng đơn hàng và tự động xác nhận qua SePay.</span>
                  </span>
                </span>
              </label>
            </div>
          </section>

          <p style="font-size:0.75rem;color:var(--color-muted);">Thông tin của bạn chỉ được sử dụng để xử lý và giao đơn hàng.</p>
          <div class="order-status-banner" id="order-status-banner" role="status" aria-live="polite" hidden></div>
        </div>

        <aside aria-label="Tóm tắt đơn hàng">
          <div class="summary-box">
            <h2 class="summary-box__title">Món quà của bạn</h2>
            <p class="summary-box__count" id="summary-count">0 sản phẩm</p>

            <div class="summary-items" id="summary-items"></div>

            <div class="promo-row">
              <label for="promo-code-input" class="sr-only">Mã ưu đãi</label>
              <input class="form-input" id="promo-code-input" type="text" placeholder="Mã ưu đãi">
              <button type="button" class="btn btn--forest" id="apply-promo-btn">Áp dụng</button>
            </div>
            <p class="form-error" id="promo-message" style="color:var(--color-ink-soft);margin-top:0.35rem;" aria-live="polite"></p>

            <label class="gift-wrap-toggle">
              <input type="checkbox" id="gift-wrap-checkbox" checked>
              <span>Gói quà &amp; thiệp viết tay miễn phí</span>
            </label>

            <div class="gift-note-box" id="gift-note-box">
              <label class="form-label" for="gift-note-input" style="color:var(--color-muted);font-weight:400;display:block;margin-bottom:0.4rem;">Lời nhắn yêu thương (không bắt buộc)</label>
              <textarea class="form-textarea" id="gift-note-input" rows="2" placeholder="Gửi một điều thật ấm áp..."></textarea>
            </div>

            <div class="summary-totals">
              <div class="summary-row">
                <span>Tạm tính</span>
                <span id="summary-subtotal">0đ</span>
              </div>
              <div class="summary-row" id="summary-discount-row" hidden>
                <span>Ưu đãi (tạm tính)</span>
                <span id="summary-discount">-0đ</span>
              </div>
              <div class="summary-row">
                <span>Phí vận chuyển</span>
                <span id="summary-shipping">0đ</span>
              </div>
            </div>

            <div class="summary-total">
              <span class="summary-total__label">Tổng thanh toán</span>
              <span class="summary-total__value" id="summary-total">0đ</span>
            </div>
            <p class="summary-vat">Giá đã bao gồm thuế VAT</p>

            <button type="submit" class="btn btn--primary btn--full" id="checkout-submit-btn" style="margin-top:1.25rem;">
              <span>Đặt hàng · <span id="checkout-submit-price">0đ</span></span>
              <span aria-hidden="true">↗</span>
            </button>
            <p class="summary-consent">Bằng việc đặt hàng, bạn đồng ý với Điều khoản mua hàng và Chính sách bảo mật của chúng tôi.</p>
          </div>

          <div class="support-card">
            <h3 class="support-card__title">Luôn ở đây để giúp bạn</h3>
            <p class="support-card__meta">${escapeHtml(content.contact_email)} · ${escapeHtml(content.support_hours)}</p>
          </div>
        </aside>
      </form>
    </div>
  </main>
  ${renderFooter(content, true)}
  ${renderOverlays()}
  <div class="payment-modal" id="payment-qr-modal" role="dialog" aria-modal="true" aria-labelledby="qr-modal-title" hidden>
    <div class="payment-modal__dialog">
      <button type="button" class="payment-modal__close" id="qr-modal-close" aria-label="Đóng cửa sổ thanh toán">✕</button>
      <div id="qr-modal-step-pay">
        <p class="eyebrow">Chuyển khoản ngân hàng</p>
        <h2 class="payment-modal__title" id="qr-modal-title">Quét mã QR để thanh toán</h2>
        <p style="margin-top:0.45rem;font-size:0.8125rem;color:var(--color-ink-soft);">
          Mở ứng dụng ngân hàng, quét mã bên dưới (số tiền và nội dung đã được điền sẵn), sau đó nhấn <strong>Đã chuyển tiền</strong>.
        </p>

        <div class="payment-qr-card">
          <div class="payment-qr-box" id="qr-image-container"></div>
          <div class="payment-qr-details">
            <div class="payment-detail-row">
              <span class="payment-detail-row__label">Mã đơn hàng</span>
              <span class="payment-detail-row__val" id="qr-order-id">—</span>
            </div>
            <div class="payment-detail-row">
              <span class="payment-detail-row__label">Ngân hàng</span>
              <span class="payment-detail-row__val" id="qr-bank-code">—</span>
            </div>
            <div class="payment-detail-row">
              <span class="payment-detail-row__label">Số tài khoản</span>
              <span class="payment-detail-row__val">
                <span id="qr-account-number">—</span>
                <button type="button" class="copy-chip" data-copy-target="qr-account-number">Sao chép</button>
              </span>
            </div>
            <div class="payment-detail-row">
              <span class="payment-detail-row__label">Chủ tài khoản</span>
              <span class="payment-detail-row__val" id="qr-account-name">—</span>
            </div>
            <div class="payment-detail-row">
              <span class="payment-detail-row__label">Số tiền</span>
              <span class="payment-detail-row__val payment-detail-row__val--price" id="qr-amount">0đ</span>
            </div>
            <div class="payment-detail-row" style="border-bottom:0;padding-bottom:0;">
              <span class="payment-detail-row__label">Nội dung CK</span>
              <span class="payment-detail-row__val">
                <span id="qr-payment-code">—</span>
                <button type="button" class="copy-chip" data-copy-target="qr-payment-code">Sao chép</button>
              </span>
            </div>
          </div>
        </div>

        <div class="payment-modal__timer">
          <span>Trạng thái: <strong id="qr-status-label">Chờ chuyển khoản</strong></span>
          <span>Giữ đơn trong: <strong id="qr-countdown">30:00</strong></span>
        </div>

        <p class="form-error" id="qr-modal-error" aria-live="polite" style="margin-top:0.5rem;"></p>

        <div class="payment-modal__actions">
          <button type="button" class="btn btn--primary btn--full" id="confirm-transfer-btn">
            <span>Đã chuyển tiền</span>
            <span aria-hidden="true">↗</span>
          </button>
          <a href="#" id="open-payment-page-link" class="inline-link" style="justify-content:center;font-size:0.75rem;">Mở trang thanh toán riêng ↗</a>
        </div>
      </div>

      <div id="qr-modal-step-done" hidden>
        <p class="eyebrow">Cảm ơn bạn</p>
        <h2 class="payment-modal__title" id="done-modal-title">Đơn hàng đã được ghi nhận</h2>
        <div class="payment-success-box" id="done-modal-summary"></div>
        <div class="payment-modal__actions">
          <a href="/" class="btn btn--primary btn--full">Về trang chủ ↗</a>
          <a href="/collections/" class="btn btn--outline btn--full">Tiếp tục xem sản phẩm</a>
        </div>
      </div>
    </div>
  </div>
  <script type="module" src="/assets/js/main.js"></script>
  <script type="module" src="/assets/js/checkout.js"></script>
</body>
</html>`;
}

function buildCollectionsHtml({ content, categories, products }) {
  return `<!DOCTYPE html>
<html lang="vi">
${renderHead({
  title: 'Bộ sưu tập mùa lễ | Merry & Gather',
  description: 'Khám phá toàn bộ sản phẩm trang trí Giáng sinh, Thanksgiving, nến thơm và hộp quà tặng từ Merry & Gather.',
  canonicalPath: '/collections/',
})}
<body>
  ${renderHeader(content)}
  <main id="main-content">
    <div class="container">
      <div class="page-banner">
        <p class="eyebrow">Holiday Collection</p>
        <h1 class="page-banner__title">Những món đồ nhỏ, cho mùa lễ đáng nhớ.</h1>
      </div>

      <div class="filter-pills" role="group" aria-label="Lọc theo danh mục">
        <button type="button" class="filter-pill is-active" data-filter-category="all">Tất cả</button>
        ${categories
          .map(
            (cat) =>
              `<button type="button" class="filter-pill" data-filter-category="${escapeHtml(cat.slug)}">${escapeHtml(cat.name)}</button>`
          )
          .join('')}
      </div>

      <div class="product-grid" style="padding-bottom:4.5rem;">
        ${products
          .map((p) =>
            renderProductCard(
              p,
              `data-catalog-card data-category-slug="${escapeHtml(slugifyCategory(p.category))}"`
            )
          )
          .join('')}
      </div>
    </div>
  </main>
  ${renderFooter(content)}
  ${renderOverlays()}
  <script type="module" src="/assets/js/main.js"></script>
</body>
</html>`;
}

function buildCartHtml({ content }) {
  return `<!DOCTYPE html>
<html lang="vi">
${renderHead({
  title: 'Giỏ hàng | Merry & Gather',
  description: 'Kiểm tra giỏ quà của bạn trước khi tiến hành thanh toán tại Merry & Gather.',
  canonicalPath: '/cart/',
})}
<body>
  ${renderHeader(content)}
  <main id="main-content">
    <div class="container">
      <div class="page-banner">
        <p class="eyebrow">Bước 01 / 03</p>
        <h1 class="page-banner__title">Giỏ quà của bạn</h1>
      </div>
      <div class="cart-page-grid">
        <div id="cart-page-items"></div>
        <aside class="summary-box">
          <h2 class="summary-box__title">Tóm tắt tạm tính</h2>
          <div class="summary-totals" style="margin-top:1.25rem;">
            <div class="summary-row"><span>Tạm tính</span><span id="cart-page-subtotal">0đ</span></div>
            <div class="summary-row"><span>Phí vận chuyển</span><span id="cart-page-shipping">0đ</span></div>
          </div>
          <div class="summary-total">
            <span class="summary-total__label">Tổng tạm tính</span>
            <span class="summary-total__value" id="cart-page-total">0đ</span>
          </div>
          <a href="/checkout/" id="cart-page-checkout-link" class="btn btn--primary btn--full" style="margin-top:1.25rem;">Tiến hành thanh toán ↗</a>
        </aside>
      </div>
    </div>
  </main>
  ${renderFooter(content)}
  ${renderOverlays()}
  <script type="module" src="/assets/js/main.js"></script>
  <script type="module" src="/assets/js/checkout.js"></script>
</body>
</html>`;
}

function buildPaymentHtml({ content }) {
  return `<!DOCTYPE html>
<html lang="vi">
${renderHead({
  title: 'Thanh toán chuyển khoản QR | Merry & Gather',
  description: 'Quét mã QR chuyển khoản và xác nhận thanh toán đơn hàng tại Merry & Gather.',
  canonicalPath: '/payment/',
})}
<body>
  ${renderHeader(content)}
  <main id="main-content">
    <div class="container" style="padding-block:3.5rem 5rem;max-width:680px;">
      <p class="eyebrow">Thanh toán chuyển khoản</p>
      <h1 class="checkout-hero__title" style="margin-bottom:0.75rem;">Quét mã QR để hoàn tất đơn hàng</h1>
      <div id="payment-page-root">
        <div class="summary-box">
          <p>Đang tải thông tin thanh toán...</p>
        </div>
      </div>
    </div>
  </main>
  ${renderFooter(content, true)}
  ${renderOverlays()}
  <script type="module" src="/assets/js/main.js"></script>
  <script type="module" src="/assets/js/payment.js"></script>
</body>
</html>`;
}

function build404Html({ content }) {
  return `<!DOCTYPE html>
<html lang="vi">
${renderHead({
  title: 'Không tìm thấy trang | Merry & Gather',
  description: 'Trang bạn tìm kiếm hiện không tồn tại hoặc sản phẩm đã ngừng kinh doanh.',
  canonicalPath: '/404.html',
})}
<body>
  ${renderHeader(content)}
  <main id="main-content" class="container error-404">
    <p class="eyebrow">404 · Không tìm thấy nội dung</p>
    <h1 class="error-404__title">Có vẻ góc nhỏ này chưa được thắp nến.</h1>
    <p style="margin-top:1rem;color:var(--color-muted);">Liên kết bạn vừa mở không tồn tại hoặc sản phẩm đã tạm ẩn.</p>
    <div style="margin-top:2rem;display:flex;justify-content:center;gap:0.85rem;flex-wrap:wrap;">
      <a href="/" class="btn btn--primary">Về trang chủ ↗</a>
      <a href="/collections/" class="btn btn--outline">Xem bộ sưu tập</a>
    </div>
  </main>
  ${renderFooter(content)}
  ${renderOverlays()}
  <script type="module" src="/assets/js/main.js"></script>
</body>
</html>`;
}

async function main() {
  const rawCsv = await fs.readFile(csvPath, 'utf8');
  const parsed = parseCsv(rawCsv);
  const validation = validateStoreCsv(parsed);
  if (!validation.valid) {
    throw new Error(`CSV invalid: ${validation.errors.join(' | ')}`);
  }

  // Strictly extract ONLY active public records (never customer/order/payment)
  const content = {};
  const categories = [];
  const products = [];

  for (const row of parsed.rows) {
    if (row.status !== 'active') continue;
    if (row.record_type === 'site_content') {
      content[row.content_key] = row.content_value;
    } else if (row.record_type === 'category') {
      categories.push({
        record_id: row.record_id,
        slug: row.slug,
        name: row.name,
        short_description: row.short_description,
        primary_image: row.primary_image,
        sort_order: Number(row.sort_order) || 999,
      });
    } else if (row.record_type === 'product') {
      products.push({
        record_id: row.record_id,
        slug: row.slug,
        name: row.name,
        category: row.category,
        short_description: row.short_description,
        description: row.description,
        price_vnd: Number(row.price_vnd),
        compare_at_price_vnd: row.compare_at_price_vnd ? Number(row.compare_at_price_vnd) : 0,
        sku: row.sku,
        stock_quantity: Number(row.stock_quantity) || 0,
        is_featured: row.is_featured === 'true',
        is_new: row.is_new === 'true',
        is_bestseller: row.is_bestseller === 'true',
        badge: row.badge,
        primary_image: row.primary_image,
        gallery_images: row.gallery_images ? row.gallery_images.split('|').filter(Boolean) : [],
        sort_order: Number(row.sort_order) || 999,
        variant_label: row.content_key === 'variant_label' ? row.content_value : 'Tiêu chuẩn',
        seo_title: row.seo_title,
        seo_description: row.seo_description,
      });
    }
  }

  categories.sort((a, b) => a.sort_order - b.sort_order);
  products.sort((a, b) => a.sort_order - b.sort_order);

  // Public catalog artifact (NO customer/order/payment data)
  const publicCatalogJs = `// Auto-generated from store_data_all_in_one.csv (public active records only)
export const STORE_CONFIG = ${JSON.stringify(
    {
      free_shipping_threshold_vnd: Number(content.free_shipping_threshold_vnd || 800000),
      standard_shipping_fee_vnd: Number(content.standard_shipping_fee_vnd || 30000),
      contact_email: content.contact_email || 'hello@merryandgather.vn',
    },
    null,
    2
  )};

export const PRODUCTS = ${JSON.stringify(
    products.map((p) => ({
      record_id: p.record_id,
      slug: p.slug,
      name: p.name,
      category: p.category,
      short_description: p.short_description,
      price_vnd: p.price_vnd,
      compare_at_price_vnd: p.compare_at_price_vnd,
      stock_quantity: p.stock_quantity,
      variant_label: p.variant_label,
      primary_image: p.primary_image,
      badge: p.badge,
    })),
    null,
    2
  )};
`;

  await fs.writeFile(path.join(webDir, 'assets', 'js', 'catalog-data.js'), publicCatalogJs, 'utf8');
  await fs.writeFile(path.join(webDir, 'index.html'), buildHomeHtml({ content, products }), 'utf8');
  await fs.mkdir(path.join(webDir, 'collections'), { recursive: true });
  await fs.writeFile(
    path.join(webDir, 'collections', 'index.html'),
    buildCollectionsHtml({ content, categories, products }),
    'utf8'
  );
  await fs.mkdir(path.join(webDir, 'cart'), { recursive: true });
  await fs.writeFile(path.join(webDir, 'cart', 'index.html'), buildCartHtml({ content }), 'utf8');
  await fs.mkdir(path.join(webDir, 'checkout'), { recursive: true });
  await fs.writeFile(path.join(webDir, 'checkout', 'index.html'), buildCheckoutHtml({ content }), 'utf8');
  await fs.mkdir(path.join(webDir, 'payment'), { recursive: true });
  await fs.writeFile(path.join(webDir, 'payment', 'index.html'), buildPaymentHtml({ content }), 'utf8');
  await fs.writeFile(path.join(webDir, '404.html'), build404Html({ content }), 'utf8');

  // Clean and rebuild product detail pages
  const productsRoot = path.join(webDir, 'products');
  await fs.rm(productsRoot, { recursive: true, force: true });
  await fs.mkdir(productsRoot, { recursive: true });

  for (const product of products) {
    const others = products.filter((p) => p.slug !== product.slug);
    const relatedProducts = [...others, product].slice(0, 4);
    const dir = path.join(productsRoot, product.slug);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(
      path.join(dir, 'index.html'),
      buildProductDetailHtml({ product, relatedProducts, content }),
      'utf8'
    );
  }

  console.log(
    `Built static site: index.html, collections, cart, checkout, payment, 404, and ${products.length} product pages.`
  );
}

main().catch((err) => {
  console.error('[FATAL] Static build failed:', err);
  process.exitCode = 1;
});
